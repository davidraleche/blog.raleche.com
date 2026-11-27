# Builds the raleche.com newsletter flows for Langflow (Chat Input -> Gemini (Vertex AI) -> Chat Output) from specs*.json.
# Needs /tmp/lf_starters.json (GET /api/v1/starter-projects/) and cc_out.json (POST /api/v1/custom_component with
# vertex_gemini.py); then POST each flow_*.json to /api/v1/flows/ on langflow-api. See lib/langflow.ts for the inputs.
import json, sys, copy, random, string
starters = json.load(open('/tmp/lf_starters.json'))
bp = [p for p in starters if p['name'] == 'Basic Prompting'][0]
nodes = {n['data']['type']: n for n in bp['data']['nodes']}
gem = json.load(open('cc_out.json'))['data']
rid = lambda: ''.join(random.choice(string.ascii_letters) for _ in range(5))
enc = lambda o: json.dumps(o, separators=(',', ':')).replace('"', 'œ')

def node(kind, template_node, x, y, overrides=None):
    nid = f"{kind}-{rid()}"
    tn = copy.deepcopy(template_node)
    for k, v in (overrides or {}).items(): tn['template'][k]['value'] = v
    return {"id": nid, "type": "genericNode", "position": {"x": x, "y": y}, "data": {"id": nid, "type": kind, "node": tn}}

def edge(src, out_name, out_types, tgt, field, in_types):
    sh = {"dataType": src['data']['type'], "id": src['id'], "name": out_name, "output_types": out_types}
    th = {"fieldName": field, "id": tgt['id'], "inputTypes": in_types, "type": "str" if in_types == ["Message"] else "other"}
    s, t = enc(sh), enc(th)
    return {"id": f"reactflow__edge-{src['id']}{s}-{tgt['id']}{t}", "source": src['id'], "target": tgt['id'], "sourceHandle": s, "targetHandle": t, "data": {"sourceHandle": sh, "targetHandle": th}, "animated": False, "className": ""}

def flow(name, description, instructions, temperature):
    ci = node("ChatInput", nodes["ChatInput"]["data"]["node"], 0, 200)
    g = node("VertexGemini", gem, 420, 120, {"system_message": instructions, "temperature": temperature})
    co = node("ChatOutput", nodes["ChatOutput"]["data"]["node"], 860, 200)
    ci_out = ci['data']['node']['outputs'][0]
    co_in = co['data']['node']['template']['input_value'].get('input_types', ["Message"])
    gin = g['data']['node']['template']['input_value'].get('input_types', ["Message"])
    edges = [edge(ci, ci_out['name'], ci_out.get('types', ["Message"]), g, "input_value", gin),
             edge(g, "text_output", ["Message"], co, "input_value", co_in)]
    return {"name": name, "description": description, "data": {"nodes": [ci, g, co], "edges": edges, "viewport": {"x": 0, "y": 0, "zoom": 0.8}}}

specs = json.load(open(sys.argv[1]))
for i, s in enumerate(specs):
    json.dump(flow(s['name'], s['description'], s['instructions'], s['temperature']), open(f"flow_{i}.json", "w"))
print(len(specs), "flows written")
