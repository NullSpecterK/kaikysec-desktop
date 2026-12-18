#!/usr/bin/env bash
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
work="$(mktemp -d)"
out="$PWD/linux-output"
mkdir -p "$out" "$work/app/icons"
ver=1.0.4
pkg=kaikysec-trilha
electron=45.8.2
python "$here/fetch.py" "$here/manifest.json" "$work/app/trilha"
printf '%s  %s\n' 706bc79e91938728b01195af55e066e4502f9c02c610d8cb3749a6f98ce5ae2f "$work/app/trilha/trilha.html" | sha256sum -c -
cp "$work/app/trilha/app-icons/kaikysec-512.png" "$work/app/icons/icon.png"
cp "$here/main.cjs" "$work/app/main.cjs"
printf '{"name":"kaikysec-trilha","version":"%s","private":true,"main":"main.cjs","license":"UNLICENSED"}\n' "$ver" > "$work/app/package.json"
curl -fsSL --retry 2 --output "$work/electron.zip" "https://github.com/electron/electron/releases/download/v${electron}/electron-v${electron}-linux-x64.zip"
printf '%s  %s\n' fac4e412c83c71d4fe78c098aba46486db84e76e7511bce28dfe914ee2c737a3 "$work/electron.zip" | sha256sum -c -
dst="$work/tree"
install -d "$dst/opt/$pkg" "$dst/usr/bin" "$dst/usr/share/applications" "$dst/usr/share/icons/hicolor/512x512/apps"
unzip -qo "$work/electron.zip" -d "$dst/opt/$pkg"
mv "$dst/opt/$pkg/electron" "$dst/opt/$pkg/$pkg"
rm -f "$dst/opt/$pkg/resources/default_app.asar"
chmod 0755 "$dst/opt/$pkg/$pkg" "$dst/opt/$pkg/chrome_crashpad_handler"
chmod 4755 "$dst/opt/$pkg/chrome-sandbox"
npm install --prefix "$work/build-only" --ignore-scripts --no-audit --no-fund @electron/asar@4.3.4
"$work/build-only/node_modules/.bin/asar" pack "$work/app" "$dst/opt/$pkg/resources/app.asar"
ln -s "/opt/$pkg/$pkg" "$dst/usr/bin/$pkg"
install -m 0644 "$work/app/icons/icon.png" "$dst/usr/share/icons/hicolor/512x512/apps/$pkg.png"
cat > "$dst/usr/share/applications/$pkg.desktop" <<'DESKTOP'
[Desktop Entry]
Name=KaikySec Trilha
Comment=Trilha de cibersegurança
Exec=/opt/kaikysec-trilha/kaikysec-trilha
Icon=kaikysec-trilha
Type=Application
Terminal=false
Categories=Education;
StartupWMClass=kaikysec-trilha
DESKTOP

install -d "$dst/DEBIAN"
cat > "$dst/DEBIAN/control" <<CONTROL
Package: $pkg
Version: $ver
Section: education
Priority: optional
Architecture: amd64
Maintainer: Kaiky Yoshio
Depends: libgtk-3-0t64 | libgtk-3-0, libnss3, libxss1, libasound2t64 | libasound2, libgbm1, libxkbcommon0, libatk-bridge2.0-0t64 | libatk-bridge2.0-0
Homepage: https://kaikysec.vercel.app/
Description: KaikySec Trilha de Cibersegurança para desktop
 Conteúdo de estudo em português integrado ao aplicativo. Prévia de teste.
CONTROL
deb="$out/KaikySec-Trilha-${ver}-Linux-amd64.deb"
dpkg-deb --root-owner-group -Zxz -z3 -b "$dst" "$deb"
rm -rf "$dst/DEBIAN"

rpmdir="$work/rpmbuild"
mkdir -p "$rpmdir"/{BUILD,BUILDROOT,RPMS,SOURCES,SPECS,SRPMS}
cat > "$rpmdir/SPECS/$pkg.spec" <<SPEC
Name: $pkg
Version: $ver
Release: 1
Summary: Trilha de cibersegurança para desktop
License: Proprietary
URL: https://kaikysec.vercel.app/
BuildArch: x86_64
AutoReqProv: no
Requires: gtk3, nss, libXScrnSaver, alsa-lib, libgbm, libxkbcommon, at-spi2-core
%description
Conteúdo de estudo em português integrado ao aplicativo. Prévia de teste.
%prep
%build
%install
mkdir -p %{buildroot}
cp -a "$dst"/. "%{buildroot}/"
%files
%defattr(-,root,root,-)
/opt/$pkg
/usr/bin/$pkg
/usr/share/applications/$pkg.desktop
/usr/share/icons/hicolor/512x512/apps/$pkg.png
SPEC
rpmbuild -bb "$rpmdir/SPECS/$pkg.spec" --define "_topdir $rpmdir" --define '_binary_payload w3.zstdio' --define '__os_install_post %{nil}' --define 'debug_package %{nil}'
rpmfile="$out/$pkg-${ver}-1.x86_64.rpm"
cp "$rpmdir"/RPMS/x86_64/*.rpm "$rpmfile"
rpm -qip "$rpmfile" | grep -E '^(Name|Version|Architecture|Signature)'
rpm -qlp "$rpmfile" | grep '/opt/kaikysec-trilha/resources/app.asar'

cat > "$dst/.PKGINFO" <<PKGINFO
pkgname = $pkg
pkgbase = $pkg
pkgver = $ver-1
pkgdesc = Trilha de cibersegurança para desktop, prévia de teste
url = https://kaikysec.vercel.app/
builddate = $(date +%s)
packager = Kaiky Yoshio
size = $(du -sb "$dst" | cut -f1)
arch = x86_64
license = LicenseRef-Restricted
depend = gtk3
depend = nss
depend = libxss
depend = alsa-lib
depend = mesa
depend = libxkbcommon
depend = at-spi2-core
PKGINFO
archfile="$out/$pkg-${ver}-1-x86_64.pkg.tar.zst"
(
 cd "$dst"
 bsdtar --format=mtree --options='!all,use-set,type,uid,gid,mode,time,size,sha256,link' -cf - .PKGINFO opt usr | gzip -n > .MTREE
 tar --format=posix --numeric-owner --owner=0 --group=0 -cf - .PKGINFO .MTREE opt usr | zstd -T2 -3 -o "$archfile"
)
tar --zstd -xOf "$archfile" .PKGINFO | grep -E '^(pkgname|pkgver|arch) = '
tar --zstd -tf "$archfile" | grep -Fx 'opt/kaikysec-trilha/resources/app.asar'
printf '{"website":"%s","deployment":"%s","electron":"%s","deb":"Ubuntu native tested separately","rpm":"Metadata/payload only","arch":"Metadata/payload only"}\n' \
  'https://kaikysec-gfmw3it1e-trilha-ciberseguranca.vercel.app/trilha.html' 'dpl_mQoCGwqLQAxNeUVVpZ4WMb77bpc1' "$electron" > "$out/build-origin.json"
(
 cd "$out"
 sha256sum ./*.deb ./*.rpm ./*.pkg.tar.zst > SHA256SUMS.txt
 sha256sum -c SHA256SUMS.txt
)
