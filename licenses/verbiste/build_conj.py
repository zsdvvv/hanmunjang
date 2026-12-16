"""Verbiste 활용 자료(XML)를 화면용 JSON(web/conj-data.json)으로 바꾼다.

자료 출처: Verbiste (Pierre Sarrazin, GPL-2+) · verbecc (Brett Tolbert, LGPL-3) 가 다듬은 판.
third_party/verbiste/ 에 원본 XML 과 라이선스가 있다.

실행: python tools/build_conj.py
"""
import json
import os
import xml.etree.ElementTree as ET

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
SRC = os.path.join(ROOT, 'third_party', 'verbiste')
OUT = os.path.join(ROOT, 'web', 'conj-data.json')

# XML 시제 이름 → 짧은 열쇠
TENSES = {
    ('Infinitif', 'infinitif-présent'): 'inf',
    ('Indicatif', 'présent'): 'ip',
    ('Indicatif', 'imparfait'): 'ii',
    ('Indicatif', 'futur-simple'): 'if',
    ('Indicatif', 'passé-simple'): 'ips',
    ('Conditionnel', 'présent'): 'cp',
    ('Subjonctif', 'présent'): 'sp',
    ('Subjonctif', 'imparfait'): 'si',
    ('Imperatif', 'imperatif-présent'): 'imp',
    ('Participe', 'participe-présent'): 'ppr',
    ('Participe', 'participe-passé'): 'pp',
}


def strip_doctype(raw):
    # ElementTree 는 내부 DTD 를 읽지만, 혹시 몰라 DOCTYPE 블록은 걷어 낸다
    s = raw.find('<!DOCTYPE')
    if s < 0:
        return raw
    e = raw.find(']>', s)
    return raw[:s] + raw[e + 2:]


def main():
    with open(os.path.join(SRC, 'conjugations-fr.xml'), encoding='utf-8') as f:
        croot = ET.fromstring(strip_doctype(f.read()))
    templates = {}
    for t in croot.findall('template'):
        name = t.get('name')
        suffix = name.split(':', 1)[1]
        out = {}
        for mood in t:
            for tense in mood:
                key = TENSES.get((mood.tag, tense.tag))
                if not key:
                    continue
                persons = []
                for p in tense.findall('p'):
                    persons.append([i.text or '' for i in p.findall('i')])
                out[key] = persons
        templates[name] = {'s': suffix, 't': out}

    with open(os.path.join(SRC, 'verbs-fr.xml'), encoding='utf-8') as f:
        vroot = ET.fromstring(strip_doctype(f.read()))
    verbs = []
    for v in vroot.findall('v'):
        inf = (v.findtext('i') or '').strip()
        tpl = (v.findtext('t') or '').strip()
        en = (v.findtext('en') or '').strip()
        if inf and tpl in templates:
            verbs.append(f'{inf}|{tpl}|{en}')

    data = {
        'source': 'Verbiste (Pierre Sarrazin, GPL-2+) via verbecc (Brett Tolbert, LGPL-3)',
        'templates': templates,
        'verbs': verbs,
    }
    with open(OUT, 'w', encoding='utf-8') as f:
        json.dump(data, f, ensure_ascii=False, separators=(',', ':'))
    print(f'템플릿 {len(templates)}개 · 동사 {len(verbs)}개 → {OUT} ({os.path.getsize(OUT) // 1024} KB)')


if __name__ == '__main__':
    main()
