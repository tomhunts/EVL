"""Compare deployed EVL course files against a checkout of remote main."""
import argparse
import hashlib
import re
import time
from pathlib import Path
from urllib.request import Request, urlopen

BASE = 'https://tomhunts.github.io/EVL/'
ROOT = Path(__file__).resolve().parents[3]


def checks(ids):
    paths = ['videos.json']
    for vid in ids:
        if not re.fullmatch(r'[A-Za-z0-9_-]{11}',vid):
            raise ValueError('Invalid video ID')
        paths += [f'courses/{vid}/index.html',f'videos/{vid}/metadata.json',
                  f'videos/{vid}/{vid}.en-zh.srt',f'videos/{vid}/{vid}.videolab.json']
    return list(dict.fromkeys(paths))


def compare(paths):
    mismatches = []
    for path in paths:
        local = hashlib.sha256((ROOT/path).read_bytes()).digest()
        try:
            with urlopen(Request(BASE+path,headers={'Cache-Control':'no-cache'}),timeout=20) as response:
                remote = hashlib.sha256(response.read()).digest()
            if local != remote: mismatches.append(f'{path}: 内容尚未一致')
            else: print(f'MATCH {path}',flush=True)
        except OSError as exc:
            mismatches.append(f'{path}: {exc}')
    return mismatches


def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('video_ids',nargs='+'); p.add_argument('--attempts',type=int,default=5); p.add_argument('--interval',type=int,default=30)
    a=p.parse_args()
    if not 1<=a.attempts<=10 or not 0<=a.interval<=120:
        p.error('attempts 1–10, interval 0–120 seconds')
    paths=checks(a.video_ids)
    for attempt in range(a.attempts):
        print(f'线上校验 {attempt+1}/{a.attempts}',flush=True)
        issues=compare(paths)
        if not issues:
            print('线上文件字节校验全部一致；浏览器交互仍需单独检查。')
            return
        print('\n'.join(issues),flush=True)
        if attempt+1<a.attempts:time.sleep(a.interval)
    raise SystemExit('待部署或线上文件未一致；保留中间材料并检查远端与 Pages 状态。')


if __name__=='__main__': main()
