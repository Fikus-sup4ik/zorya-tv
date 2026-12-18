// zorya-tv.pages.dev/get — one link for every device (Cloudflare Pages Function):
// Android (TV, box, phone) gets the APK, Windows gets the installer, anything else the site.
// The download starts straight away: the file is served as a download, nothing to press.
const APK = 'https://fikus-sup4ik.github.io/zorya-tv/ZORYA-TV.apk';
const EXE = 'https://fikus-sup4ik.github.io/zorya-tv/ZORYA-TV-setup.exe';

export function onRequest({ request }) {
  const ua = request.headers.get('user-agent') || '';
  let to = new URL('/', request.url).toString();
  if (/android|aft[a-z]|fire tv|bravia|googletv|smart-?tv/i.test(ua)) to = APK;
  else if (/windows/i.test(ua)) to = EXE;
  return new Response(null, { status: 302, headers: { Location: to, 'Cache-Control': 'no-store', Vary: 'User-Agent' } });
}
