import sys, json, time, os
from playwright.sync_api import sync_playwright
out=sys.argv[1]; role=sys.argv[2]; path=sys.argv[3]; tabs=sys.argv[4].split(',')
os.makedirs(out,exist_ok=True)
OFFER={"id":"o1","status":"COUNTERED","offeredPrice":270,"quantity":5000,"expiresAt":"2026-11-05T10:00:00Z","product":{"name":"Super Basmati 1121","unit":"kg","askingPrice":285,"seller":{"profile":{"fullName":"Al-Noor Rice Traders"}}},
 "rounds":[{"id":"r1","roundNumber":1,"status":"SUPERSEDED","proposerRole":"BUYER","price":270,"quantity":5000},{"id":"r2","roundNumber":2,"status":"CURRENT","proposerRole":"SELLER","price":278,"quantity":5000,"message":"Best price for this volume","paymentTerms":{"type":"ADVANCE"}}]}
ORDER={"id":"ord1","status":"CONFIRMED","totalAmount":1390000,"quantity":5000,"createdAt":"2026-10-20T10:00:00Z","product":{"name":"Super Basmati 1121","unit":"kg"},"seller":{"profile":{"fullName":"Al-Noor Rice Traders"}},"buyer":{"profile":{"fullName":"Karim Foods"}}}
def h(route, request):
    u=request.url; m=request.method
    j=lambda b,s=200: route.fulfill(status=s,content_type='application/json',body=json.dumps(b))
    if '/auth/refresh' in u: return j({"accessToken":"t"})
    if '/auth/me' in u: return j({"id":"u1","role":role,"kycStatus":"APPROVED","profile":{"fullName":"Karim Foods"}})
    if '/users/profile' in u: return j({"kycStatus":"APPROVED","avgRating":4.5,"totalReviews":3,"profile":{"fullName":"Karim Foods","businessName":"Karim Foods Pvt Ltd","city":"Lahore","province":"Punjab"}})
    if 'offers' in u: return j([OFFER])
    if 'orders' in u: return j([ORDER])
    if 'notifications' in u: return j({"unread":2,"count":2,"items":[],"data":[]})
    return j([])
with sync_playwright() as p:
    b=p.chromium.launch()
    for name,vp in (('desktop',{'width':1360,'height':900}),('mobile',{'width':390,'height':844})):
        ctx=b.new_context(viewport=vp); pg=ctx.new_page()
        pg.on('pageerror',lambda e: print('PAGEERR',str(e)[:300]))
        pg.route('http://localhost:3000/**',h)
        pg.goto('http://localhost:5199'+path,wait_until='networkidle'); time.sleep(0.8)
        for t in tabs:
            pg.goto(f'http://localhost:5199{path}?tab={t}',wait_until='networkidle'); time.sleep(0.8)
            pg.screenshot(path=f"{out}/{role}_{name}_{t}.png",full_page=True)
        ctx.close()
    b.close()
