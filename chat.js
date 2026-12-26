// Anonyme Verbindung zum Twitch-Chat (nur lesen), für Overlay und Verlauf.
(function () {
  "use strict";
  function connect(channel, { onMessage, onStatus, onDisconnect = () => {} }) {
    function receive(line, socket) {
      const msg = window.LootCore.parseIrc(line);
      if (msg.command === "PING") return socket.send("PONG :" + (msg.params[0] || ""));
      if (msg.command === "RECONNECT") return socket.drop();
      if (msg.command === "ROOMSTATE") onStatus(`Verbunden mit #${channel}`);
      onMessage(msg);
    }

    let retry = 0;
    function open() {
      onStatus(`Verbinde mit #${channel} …`);
      const socket = new WebSocket("wss://irc-ws.chat.twitch.tv:443");
      let lastData = Date.now();
      let done = false;
      // Eigener Ping, damit eine still abgerissene Verbindung auffällt
      const heartbeat = setInterval(() => {
        if (Date.now() - lastData > 75000) return socket.drop();
        if (socket.readyState === WebSocket.OPEN) socket.send("PING :wrnlootbox");
      }, 30000);
      socket.drop = () => {
        if (done) return;
        done = true;
        clearInterval(heartbeat);
        socket.close();
        onDisconnect();
        onStatus("Verbindung getrennt, neuer Versuch …");
        setTimeout(open, Math.min(30000, 1000 * 2 ** retry++));
      };
      socket.onopen = () => {
        socket.send("CAP REQ :twitch.tv/tags twitch.tv/commands");
        socket.send("NICK justinfan" + (10000 + Math.floor(Math.random() * 80000)));
        socket.send("JOIN #" + channel);
      };
      socket.onmessage = (event) => {
        if (done) return;
        lastData = Date.now();
        retry = 0;
        for (const line of String(event.data).split("\r\n")) if (line) receive(line, socket);
      };
      socket.onclose = socket.drop;
    }

    open();
  }
  window.LootChat = { connect };
})();
