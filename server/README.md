# Multiplayer server

Needs Node.js 18 or newer and nothing else. It keeps everything in memory: lobbies vanish when the last person leaves, or when it restarts.

## Try it on your own computer

    node server/server.js --local

Then open http://localhost:8420.

## Put it on the web server

The files here assume the project is in `/var/www/search.lead.ovh`, the site is `https://search.lead.ovh` and Node is at `/usr/bin/node` (check with `which node`). If not, change them first. The service can't see inside home folders, so Node installed with nvm won't work.

1. Get the new code: `cd /var/www/search.lead.ovh && sudo git pull`

2. Start the server, now and whenever the machine boots:

       sudo cp server/grimsby.service /etc/systemd/system/
       sudo systemctl daemon-reload
       sudo systemctl enable --now grimsby
       journalctl -u grimsby -n 20

   Within about a minute the last line should say `All maps ready`.

3. Copy what's in `server/nginx.conf` over the site's file in nginx, keeping a copy of the old one outside the folder nginx reads. Then: `sudo nginx -t && sudo systemctl reload nginx`. If `nginx -t` says the test failed, nothing has changed yet. A warning that `listen ... http2` is deprecated is fine: the newer wording doesn't work on older versions of nginx.

4. Check it from anywhere:

       curl -s -o /dev/null -w '%{http_code}\n' https://search.lead.ovh/server/server.js     # 404: the code is private
       curl -s -o /dev/null -w '%{http_code}\n' https://search.lead.ovh/.git/config          # 404
       curl -s -o /dev/null -w '%{http_code}\n' https://search.lead.ovh/play                 # 404: it's there, but only talks to the game
       curl -s -o /dev/null -w '%{http_code}\n' http://search.lead.ovh:8420/                 # 000: can't be reached directly

   A 502 from `/play` means the server isn't running.

The server only listens on the machine itself, so port 8420 doesn't need opening in the firewall. After pulling new code, run `sudo systemctl restart grimsby`, or players and server may disagree about the maps. That ends any matches being played.

If the site is behind Cloudflare or another proxy, everyone will seem to come from the same few addresses and the limits will catch real players. Set up nginx's `real_ip_header` first.

## Checking it

These need Node.js 22 or newer, and start a server of their own, so run them on your own computer rather than the live one.

    node server/testnames.js        every script: names that don't exist, or are used twice, and files nothing loads
    node server/testsame.js         whether the game draws, sounds and plays exactly as it did at the last commit, for changes that shouldn't show.
                                    Takes a commit to compare with, and part of a test's name: node server/testsame.js HEAD enemies
    node server/test.js             the rules, and signing in
    node server/testlarge.js        cars, chests and guns on large maps
    node server/testcoop.js         co-op: settings, playing, friendly fire, nonsense, four big matches at once (uses ports 8460 to 8464)
    node server/testattack.js       ten kinds of attack, while somebody else is playing (uses ports 8440 to 8450)
    node server/testload.js people  nearly 400 people at once
    node server/testload.js bots    five large matches full of bots
