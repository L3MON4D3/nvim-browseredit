// track which tab some connection between nvim and an input belongs to.
connid_to_tabid = {}

let port = browser.runtime.connectNative("nvim_browseredit_native");

// log plaintext to console, emit notifications for structured data.
port.onMessage.addListener((msg) => {
  if (typeof(msg) === "string") {
    console.log("Received: " + msg);
  } else {
    if (msg.type === "input_update") {
      console.log("updating input " + msg.id)
      code = `
        connid=${msg.id}
        new_text=${JSON.stringify(msg.content)}
        nvim_browseredit_connid_to_elem[connid].value = new_text
      `
      browser.tabs.executeScript({
        code: code
      });
    }
    if (msg.type === "input_close") {
      console.log("closing input " + msg.id)
    }
  }
});

/*
Listen for the native messaging port closing.
*/
port.onDisconnect.addListener((port) => {
  if (port.error) {
    console.log(`Disconnected due to an error: ${port.error.message}`);
  } else {
    // The port closed for an unspecified reason. If this occurred right after
    // calling `browser.runtime.connectNative()` there may have been a problem
    // starting the the native messaging client in the first place.
    // https://developer.mozilla.org/en-US/docs/Mozilla/Add-ons/WebExtensions/Native_messaging#troubleshooting
    console.log(`Disconnected`, port);
  }
});

current_connid = 0

function onGot(tabInfo) {
  console.log(tabInfo)
}
browser.commands.onCommand.addListener((command) => {
  connid = current_connid

  ++current_connid

  browser.tabs.query({active: true, currentWindow: true}).then((res) => {
    tabid = res[0].id
    connid_to_tabid[connid] = tabid
  });

  executing = browser.tabs.executeScript({
    code: `
    if (typeof nvim_browseredit_connid_to_elem === "undefined") {
      nvim_browseredit_connid_to_elem = {}
    }
    nvim_browseredit_connid_to_elem[${connid}] = document.activeElement

    active = document.activeElement

    valid_nodes = {
      TEXTAREA: undefined,
      INPUT: undefined
    }

    if (!active.nodeName in valid_nodes) {
      res = undefined
    } else {
      res = {
        value: active.value,
        name: active.nodeName.toLocaleLowerCase()
      }
    }

    res
    `
  })
  executing.then((res) => {
    res = res[0]
    if (res != undefined) {
      port.postMessage({command: "open_input", id: connid, initial_text: res.value, name: res.name})
    }
  })
});
