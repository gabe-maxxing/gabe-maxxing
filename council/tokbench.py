import tiktoken, gzip, base64, zlib
enc={n:tiktoken.get_encoding(n) for n in ["o200k_base","cl100k_base"]}
S={
"English":"Task 7 is done: Whitney now runs on Ubuntu, pull request merged, tests green. Next: Harrie repo. Risk: none.",
"English terse":"T7 done: Whitney on Ubuntu, PR merged, CI green. Next T6 Harrie. Risk none.",
"Crow code (zh)":"好 T7 惠→Ubuntu|PR合 CI绿\n下 T6 哈\n疑 无",
"Chinese prose":"任务七完成:Whitney现在在Ubuntu上运行,合并请求已合并,测试通过。下一步:Harrie仓库。风险:无。",
"Japanese":"タスク7完了:WhitneyはUbuntuで動作、PRマージ済み、テスト合格。次:Harrieリポジトリ。リスク:なし。",
"Arabic":"المهمة 7 تمت: ويتني تعمل الآن على أوبونتو، تم دمج طلب السحب، الاختبارات ناجحة. التالي: مستودع هاري. المخاطر: لا شيء.",
"Braille":"⠞⠁⠎⠅ ⠼⠛ ⠊⠎ ⠙⠕⠝⠑⠒ ⠺⠓⠊⠞⠝⠑⠽ ⠝⠕⠺ ⠗⠥⠝⠎ ⠕⠝ ⠥⠃⠥⠝⠞⠥",
"Numbers only":"7.1 4.3 12 1 6.0 0",
}
eng=S["English"].encode()
S["gzip+base64 of English"]=base64.b64encode(gzip.compress(eng)).decode()
S["zlib+base85 of English"]=base64.b85encode(zlib.compress(eng,9)).decode()
for k,v in S.items():
    print(f"{k:26s} chars={len(v):4d}  o200k={len(enc['o200k_base'].encode(v)):3d}  cl100k={len(enc['cl100k_base'].encode(v)):3d}")
