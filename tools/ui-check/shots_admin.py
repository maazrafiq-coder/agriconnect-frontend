# Dev-only: admin/account/auth screenshots with throw-away fixtures. Usage: python3 shots_admin.py <outdir>
import sys, json, time, os
from playwright.sync_api import sync_playwright
out=sys.argv[1]; os.makedirs(out,exist_ok=True)
U=[{"id":"u1","agriConnectId":"AGC-0001","phoneNumber":"+923001234567","role":"BUYER","kycStatus":"SUBMITTED","isActive":True,"profile":{"fullName":"Karim Foods","city":"Lahore"}},
   {"id":"u2","agriConnectId":"AGC-0002","phoneNumber":"+923007654321","role":"SELLER","kycStatus":"APPROVED","isActive":False,"profile":{"fullName":"Al-Noor Traders","city":"Multan"}}]
def mk(role):
    def h(route, request):
        u=request.url
        j=lambda b: route.fulfill(status=200,content_type='application/json',body=json.dumps(b))
        if '/auth/refresh' in u: return j({"accessToken":"t"})
        if '/auth/me' in u: return j({"id":"a1","role":role,"kycStatus":"APPROVED","profile":{"fullName":"Admin"}})
        if '/users/profile' in u or u.endswith('/users/me'): return j({"id":"a1","role":role,"agriConnectId":"AGC-9","kycStatus":"APPROVED","phoneNumber":"+923000000000","isPhoneVerified":True,"createdAt":"2026-01-01T00:00:00Z","profile":{"fullName":"Sample User","city":"Lahore","province":"Punjab"}})
        if 'admin/users' in u or '/users?' in u: return j({"data":U,"meta":{"total":2,"totalPages":1}})
        if 'admin/products' in u: return j({"data":[],"meta":{"total":0,"totalPages":1}})
        if 'admin/orders' in u: return j({"data":[],"meta":{"total":0}})
        if 'notifications' in u: return j({"unread":0,"count":0,"items":[],"data":[]})
        return j([])
    return h
CASES=[('admin','/admin',['dashboard','users','marketplace','settings']),('buyer','/account',['profile','documents'])]
with sync_playwright() as p:
    b=p.chromium.launch()
    for role,path,tabs in CASES:
        for name,vp in (('desktop',{'width':1360,'height':900}),('mobile',{'width':390,'height':844})):
            ctx=b.new_context(viewport=vp); pg=ctx.new_page()
            pg.on('pageerror',lambda e: print('PAGEERR',str(e)[:300]))
            pg.route('http://localhost:3000/**',mk(role))
            for t in tabs:
                pg.goto(f'http://localhost:5199{path}?tab={t}',wait_until='networkidle'); time.sleep(0.8)
                pg.screenshot(path=f"{out}/{role}_{name}_{t}.png",full_page=True)
            ctx.close()
    # public: login/register modal
    for name,vp in (('desktop',{'width':1360,'height':900}),('mobile',{'width':390,'height':844})):
        ctx=b.new_context(viewport=vp); pg=ctx.new_page()
        pg.route('http://localhost:3000/**',lambda r,q: r.fulfill(status=401,content_type='application/json',body='{}') if 'auth' in q.url else r.fulfill(status=200,content_type='application/json',body='[]'))
        pg.goto('http://localhost:5199/help',wait_until='networkidle'); time.sleep(0.5)
        pg.screenshot(path=f"{out}/help_{name}.png",full_page=True)
        pg.get_by_role('button',name='Register').first.click(); time.sleep(0.6)
        pg.screenshot(path=f"{out}/register_{name}.png")
        ctx.close()
    b.close()
