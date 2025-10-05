The goal of this extension is editing text on webpages (only in firefox for now) with neovim.

# Tests
## Works
* gmail compose: https://mail.google.com/mail/u/0/#inbox
* github issue comment
* bluesky post editor (but converts newlines to spaces)
* https://ghosttext.fregante.com/test/
  * textarea, contenteditable, CodeMirror6, Ace

## Does not work
* https://ghosttext.fregante.com/test/
  * CodeMirror5, Monaco, iframe
