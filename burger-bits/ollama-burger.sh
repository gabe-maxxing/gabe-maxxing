#!/bin/sh
# Burger Bits · ask one installed local Ollama model to choose from five burgers.
set -eu
set -f
usage() {
    printf '%s\n' 'Usage: sh ollama-burger.sh [auto|MODEL] [en|nl|fr|zh|ar|ru]' \
        'Examples: sh ollama-burger.sh auto nl' \
        '          sh ollama-burger.sh mistral:7b fr' \
        'Defaults to the smallest compatible installed model. No model downloads.'
}
case "${1-}" in -h|--help) usage; exit 0;; esac
if [ "$#" -gt 2 ]; then usage >&2; exit 2; fi
requested=${1-auto}
case "${2-en}" in
    en) ask='Which burger has the best flavor balance? Reply with only one number from 1 to 5.'
        chosen='Local pick'; fallback='No usable local answer. Fixed fallback, no AI.' ;;
    nl) ask='Welke burger heeft de beste smaakbalans? Geef één cijfer van 1 tot 5.'
        chosen='Lokale keuze'; fallback='Geen bruikbaar lokaal antwoord. Vaste keuze zonder AI.' ;;
    fr) ask='Quel burger est le mieux équilibré en goût ? Réponds par un chiffre de 1 à 5.'
        chosen='Choix local'; fallback='Pas de réponse locale utilisable. Choix fixe sans IA.' ;;
    ar) ask='أي برغر يتميز بأفضل توازن في النكهات؟ أجب برقم واحد فقط من 1 إلى 5.'
        chosen='اختيار النموذج المحلي'; fallback='تعذر الحصول على إجابة محلية. اختيار ثابت من دون ذكاء اصطناعي.' ;;
    ru) ask='У какого бургера самый сбалансированный вкус? Ответь одной цифрой от 1 до 5.'
        chosen='Выбор локальной модели'; fallback='Нет подходящего ответа. Фиксированный вариант без ИИ.' ;;
    zh) ask='哪个汉堡的口味最均衡？请只回答一个从 1 到 5 的数字。'
        chosen='本地模型选择'; fallback='没有可用的本地回答。使用固定的备选汉堡，未采用 AI 推荐。' ;;
    *) usage >&2; exit 2 ;;
esac
export LC_ALL=C
case "$requested" in
    ''|[!a-zA-Z0-9]*|*[!a-zA-Z0-9_./:-]*|*..*|*//*|*[Cc][Ll][Oo][Uu][Dd]*)
        printf '%s\n' 'Use an exact local model name or auto.' >&2; exit 2 ;;
esac
case "$0" in */*) recipe=${0%/*}/burger.sh;; *) recipe=./burger.sh;; esac
if [ ! -r "$recipe" ]; then printf '%s\n' 'Place burger.sh beside this script.' >&2; exit 1; fi

# Only read the local installation. Never call "ollama run" or "ollama pull".
export OLLAMA_HOST=http://127.0.0.1:11434 OLLAMA_NO_CLOUD=1 NO_PROXY='*' no_proxy='*'
post_local() {
    curl -q --noproxy '*' -fs --connect-timeout 2 --max-time "$1" \
        -H 'Content-Type: application/json' --data-binary "$3" "$OLLAMA_HOST/api/$2"
}
candidates() {
    ollama list 2>/dev/null | awk -v req="$requested" '
    BEGIN { unit["KB"]=1; unit["MB"]=1000; unit["GB"]=1000000; unit["TB"]=1000000000 }
    NR > 1 && (req == "auto" || $1 == req) && $1 ~ /^[a-zA-Z0-9][a-zA-Z0-9_.\/:+-]*$/ &&
    $1 !~ /[.][.]|\/\// && tolower($1) !~ /cloud/ && ($4 in unit) && $3+0 > 0 {
        printf "%.0f %s\n", $3*unit[$4], $1
    }' | sort -n | awk '{print $2}'
}
if command -v ollama >/dev/null 2>&1 && command -v curl >/dev/null 2>&1; then
    for model in $(candidates); do
        info=$(post_local 5 show "{\"model\":\"$model\"}") || continue
        # Reject remote aliases too. Fail closed if capability data is absent.
        if ! printf '%s\n' "$info" | awk '
            /"remote_(host|model)"[[:space:]]*:/ {remote=1}
            /"capabilities"[[:space:]]*:[[:space:]]*\[[^]]*"completion"/ {ok=1}
            END {exit (remote || !ok)}'; then continue; fi
        menu='1. 0xBEEF cheese, jalapenos and five sauces. 2. 0xC0DE cheese, vegetables, mushrooms and mayo. 3. 0xCAFE cheese, jalapenos, BBQ and mayo. 4. 0x1B65 onions, relish, BBQ and hot sauce. 5. 0x38000 double bacon cheeseburger with no toppings.'
        payload="{\"model\":\"$model\",\"prompt\":\"$ask $menu\",\"stream\":false,\"format\":{\"type\":\"integer\",\"enum\":[1,2,3,4,5]},\"options\":{\"num_ctx\":2048,\"num_predict\":128}}"
        if answer=$(post_local 60 generate "$payload"); then
            # Only a single quoted digit can select a recipe. Never execute model output.
            pick=$(printf '%s\n' "$answer" | awk '
                match($0, /"response"[[:space:]]*:[[:space:]]*"[[:space:]]*[1-5][[:space:]]*"/) {
                    digit=substr($0,RSTART,RLENGTH); gsub(/[^1-5]/,"",digit); print digit; exit
                }')
            case "$pick" in
                1) id=0xBEEF;; 2) id=0xC0DE;; 3) id=0xCAFE;; 4) id=0x1B65;; 5) id=0x38000;;
                *) break;;
            esac
            printf '%s · %s · %s/5\n' "$chosen" "$model" "$pick"
            exec sh "$recipe" "$id"
        fi
        break
    done
fi
printf '%s\n' "$fallback" >&2
exec sh "$recipe" 0xC0DE
