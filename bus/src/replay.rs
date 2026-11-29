//! Replay the real brain archive (ntfy mirror `brain/YYYY-MM-DD.md`, `brain/inbox/*.md`,
//! bus inbox) through the ledger and measure what the new rules would have changed.
use crate::{parse, pager, Ledger, Line, Op, Outcome, Page, MAX_LINE};

#[derive(Clone, Debug)]
pub struct Event { pub t: i64, pub channel: &'static str, pub line: Line, pub raw: String }

pub fn days_from_civil(y: i64, m: i64, d: i64) -> i64 {
    let y = if m <= 2 { y - 1 } else { y };
    let era = if y >= 0 { y } else { y - 399 } / 400;
    let yoe = y - era * 400;
    let doy = (153 * (if m > 2 { m - 3 } else { m + 9 }) + 2) / 5 + d - 1;
    let doe = yoe * 365 + yoe / 4 - yoe / 100 + doy;
    era * 146097 + doe - 719468
}

fn ts(date: &str, hhmm: &str) -> Option<i64> {
    let p: Vec<i64> = date.split('-').filter_map(|x| x.parse().ok()).collect();
    let h: Vec<i64> = hhmm.split(':').filter_map(|x| x.parse().ok()).collect();
    if p.len() != 3 || h.len() != 2 { return None; }
    Some(days_from_civil(p[0], p[1], p[2]) * 86400 + h[0] * 3600 + h[1] * 60)
}

/// `### 🧠 TITLE · HH:MM UTC` followed by a body (ntfy mirror format).
pub fn parse_mirror(date: &str, src: &str) -> Vec<Event> {
    let mut out = vec![];
    let blocks: Vec<&str> = src.split("\n### ").collect();
    for b in blocks {
        let b = b.trim_start_matches("### ");
        let (head, body) = b.split_once('\n').unwrap_or((b, ""));
        let Some((title, time)) = head.rsplit_once(" · ") else { continue };
        let Some(t) = ts(date, time.trim().trim_end_matches(" UTC")) else { continue };
        let title = title.trim_start_matches(|c: char| !c.is_ascii_alphabetic()).trim();
        let body = body.trim();
        let ctx = title.split_whitespace().nth(2).map(|s| s.to_ascii_lowercase());
        let raw = if parse(body, ctx.as_deref()).is_ok() { body.to_string() } else { format!("{title} {body}") };
        if let Ok(line) = parse(&raw, ctx.as_deref()) { out.push(Event { t, channel: "ntfy", line, raw }); }
    }
    out
}

/// `HH:MM UTC · seat · LINE` (repo inbox) or `YYYY-MM-DD HH:MM UTC · seat · LINE` (bus inbox).
pub fn parse_inbox(date: &str, src: &str, channel: &'static str) -> Vec<Event> {
    let mut out = vec![];
    for l in src.lines() {
        let parts: Vec<&str> = l.splitn(3, " · ").collect();
        if parts.len() != 3 { continue; }
        let stamp = parts[0].trim_end_matches(" UTC");
        let (d, hm) = match stamp.split_once(' ') { Some((d, hm)) => (d, hm), None => (date, stamp) };
        let Some(t) = ts(d, hm) else { continue };
        let raw = parts[2].trim().to_string();
        if let Ok(line) = parse(&raw, Some(parts[1].trim())) { out.push(Event { t, channel, line, raw }); }
    }
    out
}

#[derive(Debug, Default)]
pub struct Report {
    pub events: usize, pub by_op: Vec<(String, usize)>, pub seats: usize, pub tasks: usize,
    pub chars_mean: f64, pub chars_p50: usize, pub chars_max: usize, pub over_limit: usize,
    pub bytes_now: usize, pub bytes_dma: usize, pub duplicates: usize, pub arbitration_losses: usize,
    pub pages_naive: usize, pub pages_policy_now: usize, pub digests: usize, pub human_lines: usize,
}

/// `utc_offset` = Gabe's offset in hours (CET = 1). Quiet hours 23–08 local.
pub fn analyse(mut ev: Vec<Event>, utc_offset: i64) -> Report {
    ev.sort_by_key(|e| (e.t, e.line.op.priority()));
    let mut r = Report { events: ev.len(), ..Default::default() };
    let mut lens: Vec<usize> = ev.iter().map(|e| e.raw.chars().count()).collect();
    lens.sort();
    r.chars_mean = lens.iter().sum::<usize>() as f64 / lens.len().max(1) as f64;
    r.chars_p50 = lens.get(lens.len() / 2).copied().unwrap_or(0);
    r.chars_max = lens.last().copied().unwrap_or(0);
    r.over_limit = lens.iter().filter(|&&n| n > MAX_LINE).count();
    r.bytes_now = ev.iter().map(|e| e.raw.len()).sum();
    // DMA: lines over the limit keep their first 200 chars + a ~60-byte link to the full text.
    r.bytes_dma = ev.iter().map(|e| if e.raw.chars().count() > MAX_LINE {
        e.raw.chars().take(200).map(|c| c.len_utf8()).sum::<usize>() + 60 } else { e.raw.len() }).sum();
    let mut ops = std::collections::BTreeMap::new();
    let mut seats = std::collections::BTreeSet::new();
    let mut tasks = std::collections::BTreeSet::new();
    let mut b = Ledger::new();
    let mut digest_open = false;
    for e in &ev {
        *ops.entry(format!("{:?}", e.line.op)).or_insert(0usize) += 1;
        seats.insert(e.line.seat.clone()); tasks.insert(e.line.task.clone());
        let out = b.apply(&e.line, e.t);
        if out.contains(&Outcome::Duplicate) {
            r.duplicates += 1;
            if std::env::var_os("BRAINBUS_DEBUG").is_some() { eprintln!("dup {} {:?} {} {}", e.channel, e.line.op, e.line.task, e.line.seat); }
            continue;
        }
        if out.iter().any(|o| matches!(o, Outcome::Lost { .. })) { r.arbitration_losses += 1; }
        if matches!(e.line.op, Op::Done | Op::Blocked) {
            r.pages_naive += 1;
            if e.line.text.split(|c: char| !c.is_ascii_alphanumeric() && c != '-').any(|w| w.eq_ignore_ascii_case("gabe")) { r.human_lines += 1; }
            let hour = (((e.t / 3600) + utc_offset).rem_euclid(24)) as u32;
            match pager(&e.line, hour, (23, 8)) {
                Page::Now => { r.pages_policy_now += 1; digest_open = false; }
                Page::Digest => if !digest_open { r.digests += 1; digest_open = true; },
                Page::Never => {}
            }
        }
    }
    r.by_op = ops.into_iter().collect();
    r.seats = seats.len(); r.tasks = tasks.len();
    r
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test] fn civil_days() { assert_eq!(days_from_civil(1970, 1, 1), 0); assert_eq!(days_from_civil(2026, 11, 29), 20786); }
    #[test] fn mirror_and_inbox_merge_and_dedup() {
        let m = "### 🧠 CLAIM T04 claude-code · 01:20 UTC\n\nCLAIM T04 claude-code · observability\n\n### 🧠 DONE T20 claude-code · 01:51 UTC\n\nhttps://x persona db\n";
        let i = "01:26 UTC · claude-code · CLAIM T04 claude-code · observability\n";
        let mut ev = parse_mirror("2026-11-29", m);
        assert_eq!(ev.len(), 2);
        assert_eq!(ev[1].line.op, Op::Done);
        ev.extend(parse_inbox("2026-11-29", i, "inbox"));
        let r = analyse(ev, 1);
        assert_eq!(r.duplicates, 1, "the inbox copy of the same CLAIM is QoS-1 duplicate");
        assert_eq!(r.pages_naive, 1);
        assert_eq!(r.digests, 1);
    }
}
