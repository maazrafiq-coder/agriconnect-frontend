import sys, json, subprocess, time, os
from playwright.sync_api import sync_playwright
out=sys.argv[1]; os.makedirs(out,exist_ok=True)
pages=sys.argv[2].split(',')
PRODUCTS=[{"id":f"p{i}","name":n,"category":"RICE","unit":"kg","quantity":q,"askingPrice":pr,"locationCity":c,"locationProvince":"Punjab","status":"ACTIVE","riceDetails":{"stage":st,"variety":v,"moisturePct":12,"grainLengthMm":7.2,"brokenPct":3},"seller":{"id":"s1","kycStatus":"APPROVED" if i%2==0 else "PENDING","profile":{"fullName":"Al-Noor Rice Traders"}}} for i,(n,q,pr,c,st,v) in enumerate([("Super Basmati 1121",12000,285,"Gujranwala","MILLED_WHITE","1121"),("IRRI-6 Paddy",30000,118,"Sheikhupura","PADDY","IRRI-6"),("Super Kernel Brown Rice",8000,240,"Lahore","BROWN","Super Kernel"),("Sella Basmati",15000,310,"Gujranwala","MILLED_WHITE","1121 Sella")])]
def handler(route, request):
    u=request.url
    if '/products?' in u or u.endswith('/products'): return route.fulfill(status=200,content_type='application/json',body=json.dumps({"data":PRODUCTS,"meta":{"total":4,"page":1,"limit":12}}))
    if '/products/p' in u: return route.fulfill(status=200,content_type='application/json',body=json.dumps({**PRODUCTS[0],'description':'Aged extra-long grain basmati, double-polished.','quantity':12000,'minOrderQty':500,'packagingType':'50kg PP bags','deliveryTerms':'Ex-warehouse'}))
    if '/cities' in u: return route.fulfill(status=200,content_type='application/json',body=json.dumps([{'id':'c1','name':'Lahore'},{'id':'c2','name':'Gujranwala'}]))
    if '/stats' in u: return route.fulfill(status=200,content_type='application/json',body=json.dumps({"verifiedSellers":128,"activeListings":342,"completedOrders":57,"verifiedWarehouses":9}))
    if '/categories' in u: return route.fulfill(status=200,content_type='application/json',body=json.dumps([{"id":"1","slug":"rice","name":"Rice","icon":"🌾"},{"id":"2","slug":"paddy","name":"Paddy","icon":"🌾"}]))
    if '/auth' in u: return route.fulfill(status=401,content_type='application/json',body='{"message":"Unauthorized"}')
    return route.fulfill(status=200,content_type='application/json',body=json.dumps({"data":[]}))
with sync_playwright() as p:
    b=p.chromium.launch()
    for name,vp in (('desktop',{'width':1360,'height':900}),('mobile',{'width':390,'height':844})):
        ctx=b.new_context(viewport=vp); pg=ctx.new_page()
        pg.route('http://localhost:3000/**',handler)
        for path in pages:
            pg.goto('http://localhost:5199'+path,wait_until='networkidle'); time.sleep(0.6)
            fn=f"{out}/{name}_{path.strip('/').replace('/','_') or 'home'}.png"
            pg.screenshot(path=fn,full_page=True)
        # modals
        pg.goto('http://localhost:5199/',wait_until='networkidle')
        pg.get_by_role('button',name='Register').first.click(); time.sleep(0.5)
        pg.screenshot(path=f"{out}/{name}_register.png")
        pg.keyboard.press('Escape')
        ctx.close()
    b.close()
