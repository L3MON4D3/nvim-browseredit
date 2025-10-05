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
        nvim_browseredit_connid_to_update_fn[connid](new_text)
      `
      // run in tab that contains the input-element.
      browser.tabs.executeScript(connid_to_tabid[msg.id], {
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
    // make sure the data structures we need exist in this tab.
    if (typeof nvim_browseredit_connid_to_update_fn === "undefined") {
      nvim_browseredit_connid_to_update_fn = {}
      by_val_nodes = {
        TEXTAREA: undefined,
        INPUT: undefined
      }
    }

    var res = undefined
    {
      // begin new scope so active is not global and we can capture it's value
      // in functions.
      const active = document.activeElement

      if (active.nodeName in by_val_nodes) {
        nvim_browseredit_connid_to_update_fn[${connid}] = function(new_text) {
          console.log(active, new_text)

          active.focus()
          document.execCommand("selectAll")
          document.execCommand("delete")
          document.execCommand("insertText", false, new_text)
        }
        res = {
          value: (active.value === undefined) ? "" : active.value,
          name: active.nodeName.toLocaleLowerCase()
        }
      }
      // console.log(active)
      if (
        active.contentEditable === "true" ||
        active.contentEditable === "" ||
        active.contentEditable === "plaintext-only" ||
        active.contenteditable === "true" ||
        active.contenteditable === "" ||
        active.contenteditable === "plaintext-only"
      ) {
        nvim_browseredit_connid_to_update_fn[${connid}] = function(new_text) {
          active.focus()
          document.execCommand("selectAll")
          document.execCommand("delete")
          document.execCommand("insertText", false, new_text)
        }
        res = {
          value: (active.innerText === undefined) ? "" : active.innerText,
          name: "contenteditable"
        }
      }
    }
    res
    `
  })
  executing.then((res) => {
    res = res[0]
    if (res != undefined) {
      open_input_msg = {command: "open_input", id: connid, initial_text: res.value, name: res.name}
      console.log("Opening input via", open_input_msg);
      port.postMessage(open_input_msg)
    } else {
      console.log("Unsupported activeElement");
    }
  }, (err) => { console.log(err) })
});
