"use strict";(()=>{var s;self.onmessage=e=>{clearInterval(s),e.data>0&&(s=setInterval(()=>self.postMessage(0),e.data))};})();
