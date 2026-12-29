// Reads a photo away from the page, so that nothing freezes while it works.
import { scan } from './scan.js';
onmessage = (e) => postMessage(scan(e.data));
