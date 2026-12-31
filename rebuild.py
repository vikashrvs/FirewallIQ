from pathlib import Path
import json
root=Path(__file__).resolve().parent
src=root/"source"
def text(p):
    return (src/p).read_text(encoding="utf8")
data=json.loads(text("examples.json"))
page=(text("shell.html").replace("PROJECT",'FirewallIQ')
      .replace("/*STYLE*/",text("base.css"))
      .replace("/*SETS*/",json.dumps(data,separators=(",",":")).replace("<",chr(92)+"u003c"))
      .replace("/*COMMON*/",text("common.js"))
      .replace("/*MODULE*/",text("workbench.js")))
(root/"workbench.html").write_text(page,encoding="utf8")
