"""İstanbul · gerçek konaklama yerleri: .yerel-veri/turkey.osm.pbf → .yerel-veri/otel-ham.json (pip install osmium). Sonra: node scripts/istanbul/oteller.mjs"""
import json, osmium
B=(27.93,40.74,29.96,41.62)
T={'hotel','hostel','guest_house','motel','apartment','chalet','resort'}
f='.yerel-veri/turkey.osm.pbf'
out=[]
for o in osmium.FileProcessor(f).with_locations().with_areas(osmium.filter.KeyFilter('tourism')).with_filter(osmium.filter.KeyFilter('tourism')):
    t=o.tags
    if t.get('tourism') not in T or 'name' not in t: continue
    try:
        if o.is_node(): x,y=o.lon,o.lat
        elif o.is_area():
            r=[(n.lon,n.lat) for ring in o.outer_rings() for n in ring]; x=sum(a for a,_ in r)/len(r); y=sum(b for _,b in r)/len(r)
        else: continue
    except Exception as e: continue
    if B[0]<x<B[2] and B[1]<y<B[3]: out.append(dict(id=(('n' if o.is_node() else 'a')+str(o.id)),lon=x,lat=y,**{'t':dict((k.k,k.v) for k in t)}))
json.dump(out,open('.yerel-veri/otel-ham.json','w'),ensure_ascii=False); print(len(out))
