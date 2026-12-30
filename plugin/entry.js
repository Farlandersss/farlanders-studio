import OBR,{buildShape} from '@owlbear-rodeo/sdk';
// Load the independent app module only once in the browser; do not bundle it twice.
const {installOwlbearAdapter}=await import('./app.js');
const {makeOwlbearAdapter}=await import('./obr-adapter.js');
OBR.onReady(()=>installOwlbearAdapter(callbacks=>makeOwlbearAdapter(OBR,buildShape,callbacks)));
