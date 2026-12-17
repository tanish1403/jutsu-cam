// Exposes one narrow call to the page: lock the window to 16:9 for Meeting mode.
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('jutsuDesktop', {
  setMeetingAspect: (on) =>
    ipcRenderer.send('meeting-aspect', { on: on === true, width: window.innerWidth, height: window.innerHeight }),
});
