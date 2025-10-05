import subprocess
import tempfile
import os
import socket
import select
import sys
import json
import struct


# Encode a message for transmission, given its content.
def encodeMessage(messageContent):
    # https://docs.python.org/3/library/json.html#basic-usage
    # To get the most compact JSON representation, you should specify
    # (',', ':') to eliminate whitespace.
    # We want the most compact representation because the browser rejects
    # messages that exceed 1 MB.
    encodedContent = json.dumps(
            messageContent,
            separators=(',', ':')).encode('utf-8')
    encodedLength = struct.pack('@I', len(encodedContent))
    return {'length': encodedLength, 'content': encodedContent}


# Send an encoded message to stdout
def sendMessage(encodedMessage):
    sys.stdout.buffer.write(encodedMessage['length'])
    sys.stdout.buffer.write(encodedMessage['content'])
    sys.stdout.buffer.flush()


def getMessage():
    rawLength = sys.stdin.buffer.read(4)
    if len(rawLength) == 0:
        sys.exit(0)
    log(rawLength)

    messageLength = struct.unpack('@I', rawLength)[0]
    log(messageLength)

    message = sys.stdin.buffer.read(messageLength).decode('utf-8')
    log(message)
    return json.loads(message)


def log(text):
    # print(text)
    # sendMessage(encodeMessage(text))
    pass


class NvimInput:
    def __init__(self, id, initial_text, name):
        dir = tempfile.mkdtemp()

        sockpath = os.path.join(dir, "sock")
        filepath = os.path.join(dir, "input.md")
        with open(filepath, "w") as f:
            f.write(initial_text)

        sock = socket.socket(socket.AF_UNIX, socket.SOCK_STREAM)
        sock.bind(sockpath)
        sock.listen(1)

        subprocess.Popen([
            "footclient",
            "-T", "floatwindow",
            "-e", "nvim",
                filepath, # noqa: 131
                f"+lua sockpath='{sockpath}'", # noqa: 131
                f"+lua name='{name}'", # noqa: 131
                f"+luafile {os.environ["NVIM_CONNECT_SCRIPT"]}"]) # noqa: 131

        # wait for connection from neovim.
        conn, _ = sock.accept()

        self.conn = conn
        self.id = id

    def recv(self):
        if self.conn.recv(4) != b"BUF:":
            # incorrect prefix => assume that the input was closed.
            return None
        else:
            len_str = b""
            while True:
                len_char = self.conn.recv(1)
                if len_char == b":":
                    break
                len_str += len_char

            len = int(len_str.decode("ascii"))
            log(f"len is {len}")
            buf_new = self.conn.recv(len)
            log(f"buffer-text is {buf_new}")
            return buf_new.decode("utf-8")

    # make this object work with select.
    def fileno(self):
        return self.conn.fileno()


def handle_extension_request(req):
    if req["command"] == "open_input":
        id = req["id"]
        log(f"got request to open input with id {id}")
        return NvimInput(
            id=id,
            name=req["name"],
            initial_text=req["initial_text"])


listen_connections = [sys.stdin]


def input_update(id, text):
    sendMessage(encodeMessage({
        "type": "input_update",
        "id": id,
        "content": text
    }))


def input_close(id):
    sendMessage(encodeMessage({
        "type": "input_close",
        "id": id
    }))


while True:
    log(f"waiting for data from {listen_connections}")
    r_rdy, _, _ = select.select(listen_connections, [], [])
    log("select success")

    if r_rdy[0] == sys.stdin:
        log("stdin")
        input = handle_extension_request(getMessage())
        listen_connections.append(input)
    else:
        conn = r_rdy[0]
        buf_content = conn.recv()
        if buf_content is None:
            # don't wait on this input anymore.
            listen_connections.remove(conn)
            input_close(conn.id)
        else:
            input_update(conn.id, buf_content)
