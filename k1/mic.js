registerProcessor('tilo-mic',class extends AudioWorkletProcessor{constructor(){super();this.b=new Float32Array(1024);this.n=0;this.o=null;this.port.onmessage=e=>{this.o=e.data}}
 process(i){const c=i[0]&&i[0][0];if(c&&this.o){for(const v of c){this.b[this.n++]=v;if(this.n===1024){this.o.postMessage(this.b.slice());this.n=0}}}return true}});
