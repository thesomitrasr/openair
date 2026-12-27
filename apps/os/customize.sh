#!/bin/bash
# Turns the plain base into TheOpenAir OS. $1 is the new system's folder.
set -eu
R=${1:?}; test -d "$R/etc"
in_() { chroot "$R" "$@"; }
echo theopenair > "$R/etc/hostname"; printf '127.0.0.1 localhost theopenair\n::1 localhost\n' > "$R/etc/hosts"
like=ubuntu; [ "$BASE" = trixie ] && like=debian
cat > "$R/usr/lib/os-release" <<O
PRETTY_NAME="TheOpenAir OS $VERSION"
NAME="TheOpenAir OS"
VERSION_ID="$VERSION"
ID=theopenair
ID_LIKE="$like debian"
VERSION_CODENAME=$BASE
UBUNTU_CODENAME=$BASE
HOME_URL="https://timidlly.com"
O
echo 'TheOpenAir OS \n \l' > "$R/etc/issue"; echo 'TheOpenAir OS' > "$R/etc/issue.net"; echo 'Welcome to TheOpenAir OS, by Timidlly.' > "$R/etc/motd"
printf 'DISTRIB_ID=TheOpenAirOS\nDISTRIB_RELEASE=%s\nDISTRIB_DESCRIPTION="TheOpenAir OS %s"\n' "$VERSION" "$VERSION" > "$R/etc/lsb-release"
echo 'en_US.UTF-8 UTF-8' > "$R/etc/locale.gen"; in_ locale-gen >/dev/null; echo 'LANG=en_US.UTF-8' > "$R/etc/default/locale"
# the person's account; the live image signs in by itself
in_ useradd -m -s /bin/bash -c "Me" -G sudo,audio,video,input,netdev,plugdev me 2>/dev/null || in_ useradd -m -s /bin/bash -c "Me" -G sudo,audio,video,input me
in_ passwd -d me >/dev/null; echo 'me ALL=(ALL) NOPASSWD:ALL' > "$R/etc/sudoers.d/live"; chmod 440 "$R/etc/sudoers.d/live"
mkdir -p "$R/etc/systemd/system/getty@tty1.service.d"; printf '[Service]\nExecStart=\nExecStart=-/sbin/agetty --autologin me --noclear %%I linux\nTTYVTDisallocate=no\n' > "$R/etc/systemd/system/getty@tty1.service.d/auto.conf"
printf '[ -z "$DISPLAY" ] && [ "$(tty)" = /dev/tty1 ] && exec startx >"$HOME/.session.log" 2>&1\n' > "$R/home/me/.bash_profile"
printf 'xset s off -dpms\nexec dbus-run-session -- /opt/theopenair/session\n' > "$R/home/me/.xinitrc"
# a disk kept from version 0.2 still starts the session by its old name
ln -s /opt/theopenair/session "$R/usr/bin/openbox-session"
# look and session
O=$R/opt/theopenair; mkdir -p "$O" "$R/etc/theopenair" "$R/usr/share/theopenair" "$R/etc/xdg/xfce4/xfconf/xfce-perchannel-xml" "$R/usr/share/fonts/theopenair"
cp "$HERE"/files/xfce/*.xml "$R/etc/xdg/xfce4/xfconf/xfce-perchannel-xml/"; cp "$HERE/files/picom.conf" "$HERE/files/wallpaper.png" "$R/etc/theopenair/"
cp "$HERE"/files/fonts/*.ttf "$R/usr/share/fonts/theopenair/" 2>/dev/null || true
cp -a "$ELECTRON" "$O/electron"; cp -a "$HERE/shell" "$O/shell"; find "$O/shell" -name __pycache__ -prune -exec rm -r {} +; cp -a "$HUB" "$O/hub"; mkdir -p "$O/browser"; cp "$BROWSER/resources/app.asar" "$O/browser/"; find "$O/electron/locales" -type f ! -name "en-*.pak" ! -name hi.pak -delete; chown -R 0:0 "$O"; chmod 4755 "$O/electron/chrome-sandbox"
cp "$HERE/test/check.mjs" "$O/check.mjs"; install -m 755 "$HERE/files/keep-changes" "$HERE/files/install-deb" "$HERE/files/session" "$O/"; install -m 755 "$HERE/files/theopenair-open" "$R/usr/local/bin/"; cp "$HERE/files/theopenair-open.desktop" "$R/usr/share/applications/"; cp "$HERE/files/mimeapps.list" "$R/etc/xdg/mimeapps.list"; mkdir -p "$O/apps"; [ -n "$APPS" ] && cp -a "$APPS"/. "$O/apps/"
cat > "$O/start-hub" <<'X'
#!/bin/sh
export OPENAIR_APPS=/opt/theopenair/apps:$HOME/.local/share/theopenair/apps OPENAIR_OPEN='["/opt/theopenair/start-app"]'
exec node /opt/theopenair/hub/hub.mjs >"$HOME/.hub.log" 2>&1
X
# the Hub and the checks run on the Node.js inside Electron: one engine in place of two
printf '#!/bin/sh\nELECTRON_RUN_AS_NODE=1 exec /opt/theopenair/electron/electron "$@"\n' > "$R/usr/local/bin/node"; chmod 755 "$R/usr/local/bin/node"
printf '#!/bin/sh\nunset ELECTRON_RUN_AS_NODE\nexec /opt/theopenair/electron/electron /opt/theopenair/shell "$@"\n' > "$O/start-app"
printf '#!/bin/sh\nexec /opt/theopenair/electron/electron /opt/theopenair/shell --force-renderer-accessibility >"$HOME/.shell.log" 2>&1\n' > "$O/start-shell"
printf '#!/bin/sh\nunset ELECTRON_RUN_AS_NODE\nexec /opt/theopenair/electron/electron /opt/theopenair/browser/app.asar --force-renderer-accessibility "$@" >>"$HOME/.browser.log" 2>&1\n' > "$R/usr/local/bin/theopenair-browser"; chmod 755 "$O"/start-* "$R/usr/local/bin/theopenair-browser"
mkdir -p "$O/apps/browser"; cp "$HERE/files/browser.json" "$O/apps/browser/openair.app.json"; cp "$HERE/files/browser.svg" "$O/apps/browser/icon.svg"
mkdir -p "$O/apps/os"; cp "$HERE/files/os.json" "$O/apps/os/openair.app.json"; cp "$HERE/files/os.svg" "$O/apps/os/icon.svg"
cat > "$R/usr/share/applications/theopenair-browser.desktop" <<'X'
[Desktop Entry]
Type=Application
Name=TheOpenAir Browser
Exec=theopenair-browser %U
Icon=/opt/theopenair/apps/browser/icon.svg
MimeType=text/html;x-scheme-handler/http;x-scheme-handler/https;
X
cat > "$R/usr/share/applications/theopenair-remove-windows.desktop" <<'X'
[Desktop Entry]
Type=Application
Name=Remove Windows programs
Exec=wine uninstaller
X
in_ update-desktop-database -q; in_ update-mime-database /usr/share/mime
# a Windows program that is marked as runnable goes to the question too, not straight to the kernel
mkdir -p "$R/etc/binfmt.d"; echo ':theopenair-windows:M::MZ::/usr/local/bin/theopenair-open:' > "$R/etc/binfmt.d/theopenair.conf"
# programs from outside get a room of their own, which needs these
printf -- '-kernel.apparmor_restrict_unprivileged_userns=0\n-kernel.unprivileged_userns_clone=1\n' > "$R/etc/sysctl.d/60-theopenair.conf"
in_ dpkg-query -W -f '${Package}\n' | sort -u > "$R/usr/share/theopenair/base"
mkdir -p "$R/home/me/TheOpenAir" "$R/home/me/Desktop" "$R/home/me/Downloads"; in_ chown -R me:me /home/me
# start-up screen
T=$R/usr/share/plymouth/themes/theopenair; mkdir -p "$T"; cp "$HERE/files/plymouth.script" "$T/theopenair.script"; cp "$HERE/files/logo.png" "$HERE/files/dot.png" "$T/"
printf '[Plymouth Theme]\nName=TheOpenAir\nModuleName=script\n\n[script]\nImageDir=/usr/share/plymouth/themes/theopenair\nScriptFile=/usr/share/plymouth/themes/theopenair/theopenair.script\n' > "$T/theopenair.plymouth"
in_ update-alternatives --install /usr/share/plymouth/themes/default.plymouth default.plymouth /usr/share/plymouth/themes/theopenair/theopenair.plymouth 200 >/dev/null; in_ update-alternatives --set default.plymouth /usr/share/plymouth/themes/theopenair/theopenair.plymouth >/dev/null; mkdir -p "$R/etc/plymouth"; printf '[Daemon]\nTheme=theopenair\n' > "$R/etc/plymouth/plymouthd.conf"
# the base's own marks: not ours to show
printf '[Settings]\ngtk-theme-name=Adwaita\ngtk-icon-theme-name=Adwaita\ngtk-font-name=Inter 10\n' > "$R/etc/gtk-3.0/settings.ini"
find "$R/etc/update-motd.d" -type f -exec chmod -x {} +; : > "$R/etc/legal"; find "$R/usr/share/pixmaps" "$R/usr/share/plymouth" -name 'ubuntu-logo*' -delete; rm -rf "$R/usr/share/icons/Humanity" "$R/usr/share/icons/Humanity-Dark" "$R/usr/share/icons/ubuntu-mono-dark" "$R/usr/share/icons/ubuntu-mono-light" "$R/usr/share/icons/LoginIcons" "$R/usr/share/fonts/truetype/ubuntu"
find "$R/usr/share/locale" -mindepth 1 -maxdepth 1 -type d ! -name 'en*' ! -name hi -exec rm -r {} +; find "$R/usr/share/man" -type f -delete
touch "$R/etc/skel/.hushlogin" "$R/home/me/.hushlogin"
printf 'virtio_gpu\nbochs\n' >> "$R/etc/initramfs-tools/modules"; sed -i 's/^COMPRESS=.*/COMPRESS=xz/' "$R/etc/initramfs-tools/initramfs.conf"; install -m 755 "$HERE/files/small-start" "$R/etc/initramfs-tools/hooks/zz-small-start"; in_ update-initramfs -u >/dev/null 2>&1
# network
printf '[main]\nplugins=keyfile\n[device]\nwifi.scan-rand-mac-address=yes\n[connection]\nwifi.cloned-mac-address=random\nethernet.cloned-mac-address=stable\nconnectivity.enabled=false\n' > "$R/etc/NetworkManager/conf.d/theopenair.conf"; mkdir -p "$R/etc/netplan"; printf 'network:\n  version: 2\n  renderer: NetworkManager\n' > "$R/etc/netplan/01.yaml"; chmod 600 "$R/etc/netplan/01.yaml"
in_ systemctl enable NetworkManager systemd-resolved >/dev/null 2>&1; in_ systemctl disable NetworkManager-wait-online >/dev/null 2>&1 || true
: > "$R/etc/machine-id"
"$HERE/trim.sh" "$R"
