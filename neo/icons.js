/*
 * LAMPA NEO — icons for the plugin store (neo/store.json "icon" field).
 * 24×24 line icons drawn for LAMPA NEO; they take the colour of the text (currentColor).
 */
(function () {
  'use strict';

  var P = {
    actors: '<circle cx="9" cy="8" r="3.2"/><path d="M3.5 19c.6-3.2 2.8-5 5.5-5s4.9 1.8 5.5 5"/><circle cx="17" cy="9" r="2.4"/><path d="M16 14.2c2.4-.2 4.1 1.3 4.6 4"/>',
    paw: '<ellipse cx="12" cy="15.5" rx="4.2" ry="3.6"/><circle cx="6.2" cy="10.4" r="1.8"/><circle cx="9.6" cy="6.6" r="1.8"/><circle cx="14.4" cy="6.6" r="1.8"/><circle cx="17.8" cy="10.4" r="1.8"/>',
    calendar: '<rect x="3.5" y="5" width="17" height="15" rx="3"/><path d="M3.5 10h17M8 3v4M16 3v4"/><path d="M12 12.6l1 2 2.2.3-1.6 1.5.4 2.2-2-1.1-2 1.1.4-2.2-1.6-1.5 2.2-.3z"/>',
    button: '<circle cx="12" cy="12" r="8.5"/><path d="M10 8.6l5.4 3.4-5.4 3.4z" fill="currentColor"/>',
    transfer: '<path d="M4 8h13l-3.5-3.5M20 16H7l3.5 3.5"/>',
    tv: '<rect x="3" y="5.5" width="18" height="12" rx="2.5"/><path d="M8.5 21h7M9 2.5l3 3 3-3"/>',
    crown: '<path d="M3.5 8l4.2 3.6L12 5l4.3 6.6L20.5 8l-1.8 10H5.3z"/><path d="M5.5 21h13"/>',
    play: '<rect x="3" y="4.5" width="18" height="15" rx="3.5"/><path d="M10 9l5 3-5 3z" fill="currentColor"/>',
    globe: '<circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17M12 3.5c2.4 2.4 3.6 5.2 3.6 8.5s-1.2 6.1-3.6 8.5c-2.4-2.4-3.6-5.2-3.6-8.5S9.6 5.9 12 3.5z"/>',
    sliders: '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2.2"/><circle cx="9" cy="17" r="2.2"/>',
    star: '<path d="M12 3.6l2.6 5.3 5.8.8-4.2 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8-4.2-4.1 5.8-.8z"/>',
    chart: '<path d="M4 20V10M10 20V4M16 20v-7M21 20H3"/>',
    hd: '<rect x="3" y="5.5" width="18" height="13" rx="3"/><path d="M7.5 9.5v5M7.5 12h3M10.5 9.5v5M14 9.5v5h1.4a2.5 2.5 0 000-5z"/>',
    image: '<rect x="3.5" y="4.5" width="17" height="15" rx="3"/><circle cx="9" cy="9.5" r="1.8"/><path d="M4 17l5-4.5 3.5 3 3-2.5L20 17"/>',
    list: '<path d="M9 6.5h11M9 12h11M9 17.5h11"/><circle cx="4.8" cy="6.5" r="1.2" fill="currentColor"/><circle cx="4.8" cy="12" r="1.2" fill="currentColor"/><circle cx="4.8" cy="17.5" r="1.2" fill="currentColor"/>',
    pulse: '<path d="M3 12h4l2.2-5 4.2 10 2.4-5H21"/>',
    grid: '<rect x="3.5" y="3.5" width="7" height="7" rx="2"/><rect x="13.5" y="3.5" width="7" height="7" rx="2"/><rect x="3.5" y="13.5" width="7" height="7" rx="2"/><rect x="13.5" y="13.5" width="7" height="7" rx="2"/>',
    badge: '<path d="M12 3l2.2 1.6 2.7-.1.8 2.6 2.2 1.6-.9 2.6.9 2.6-2.2 1.6-.8 2.6-2.7-.1L12 21l-2.2-1.6-2.7.1-.8-2.6L4.1 15.3l.9-2.6-.9-2.6 2.2-1.6.8-2.6 2.7.1z"/><path d="M9 12l2 2 4-4"/>',
    brush: '<path d="M14.5 4.5l5 5-8.2 8.2a2.5 2.5 0 01-3.5 0l-1.5-1.5a2.5 2.5 0 010-3.5z"/><path d="M6.8 14.6c-2.3.4-3.3 2.4-3.3 5 2.6 0 4.6-1 5-3.3"/>',
    hash: '<path d="M9 4l-2 16M17 4l-2 16M4.5 9h16M3.5 15h16"/>',
    loader: '<path d="M12 3.5v3M12 17.5v3M3.5 12h3M17.5 12h3M6 6l2.1 2.1M15.9 15.9L18 18M6 18l2.1-2.1M15.9 8.1L18 6"/>',
    matrix: '<path d="M6 4v5M6 12v2M10 7v9M14 4v3M14 10v8M18 6v6M18 15v4"/>',
    phone: '<rect x="6.5" y="2.5" width="11" height="19" rx="3"/><path d="M10.5 18.5h3"/>',
    trash: '<path d="M4.5 7h15M9.5 7V4.5h5V7M6.5 7l1 13h9l1-13"/><path d="M10.5 11v5.5M13.5 11v5.5"/>',
    exit: '<path d="M14 4.5H6.5a2 2 0 00-2 2v11a2 2 0 002 2H14"/><path d="M10 12h10.5M17 8.5l3.5 3.5-3.5 3.5"/>',
    noplay: '<rect x="3" y="4.5" width="18" height="15" rx="3.5"/><path d="M4.5 19L19.5 5"/>',
    filter: '<path d="M4 5h16l-6.2 7.4V19l-3.6-1.8v-4.8z"/>',
    palette: '<path d="M12 3.5a8.5 8.5 0 000 17c1.3 0 1.8-.8 1.8-1.7 0-1.5-1.3-1.7-1.3-3 0-1 .8-1.8 1.9-1.8h2.4c2.1 0 3.7-1.6 3.7-3.8 0-3.7-3.8-6.7-8.5-6.7z"/><circle cx="7.7" cy="11" r="1.2" fill="currentColor"/><circle cx="10" cy="7.3" r="1.2" fill="currentColor"/><circle cx="14.6" cy="7.3" r="1.2" fill="currentColor"/>',
    apple: '<path d="M15.5 3.5c-1.3.2-2.6 1.1-3 2.6 1.4.1 2.7-.9 3-2.6z"/><path d="M12.2 8.2c-1-.6-1.8-.9-2.8-.9-2.4 0-4.4 2-4.4 5.2 0 3.9 2.6 8 4.6 8 .9 0 1.5-.6 2.6-.6s1.6.6 2.6.6c1.4 0 2.9-2 3.7-4.3-1.8-.8-2.6-2.3-2.6-3.9 0-1.4.8-2.7 2-3.4-.8-1.1-2-1.7-3.3-1.7-1 0-1.7.4-2.4.9z"/>',
    film: '<rect x="3.5" y="4" width="17" height="16" rx="2.5"/><path d="M7.5 4v16M16.5 4v16M3.5 9h4M3.5 15h4M16.5 9h4M16.5 15h4"/>',
    cards: '<rect x="7.5" y="3.5" width="13" height="13" rx="2.5"/><path d="M16.5 20.5h-10a3 3 0 01-3-3v-10"/>',
    stack: '<path d="M12 3.5l8.5 4.5-8.5 4.5L3.5 8z"/><path d="M3.5 12.2l8.5 4.5 8.5-4.5M3.5 16.4l8.5 4.1 8.5-4.1"/>',
    clapper: '<path d="M3.5 9.5h17V19a1.5 1.5 0 01-1.5 1.5H5A1.5 1.5 0 013.5 19z"/><path d="M3.5 9.5L4.8 5l15 2.5-.3 2M8.3 5.6l2.3 3.9M13.4 6.4l2.3 3.1"/>',
    lantern: '<path d="M9.5 4.5h5M12 2.5v2M8 7.5h8l-.8 11.5H8.8z"/><path d="M7 7.5h10M7 19h10M12 11v4"/>',
    home: '<path d="M4 11l8-6.5 8 6.5V19a1.5 1.5 0 01-1.5 1.5h-4v-5.5h-5v5.5h-4A1.5 1.5 0 014 19z"/>',
    plug: '<path d="M9 3.5v4M15 3.5v4M7 7.5h10v3.5a5 5 0 01-10 0z"/><path d="M12 16v4.5"/>',
    people: '<circle cx="8" cy="9" r="2.6"/><circle cx="16" cy="9" r="2.6"/><path d="M3 18.5c.5-2.6 2.5-4.2 5-4.2s4.5 1.6 5 4.2M11 18.5c.5-2.6 2.5-4.2 5-4.2s4.5 1.6 5 4.2"/>',
    plus: '<rect x="3.5" y="3.5" width="17" height="17" rx="4"/><path d="M12 8v8M8 12h8"/>',
    dice: '<rect x="3.5" y="3.5" width="17" height="17" rx="4"/><circle cx="8.3" cy="8.3" r="1.3" fill="currentColor"/><circle cx="15.7" cy="8.3" r="1.3" fill="currentColor"/><circle cx="12" cy="12" r="1.3" fill="currentColor"/><circle cx="8.3" cy="15.7" r="1.3" fill="currentColor"/><circle cx="15.7" cy="15.7" r="1.3" fill="currentColor"/>',
    heart: '<path d="M12 20s-7.5-4.6-7.5-10.1A4.4 4.4 0 0112 7.3a4.4 4.4 0 017.5 2.6C19.5 15.4 12 20 12 20z"/>',
    bookmark: '<path d="M6.5 3.5h11v17l-5.5-4-5.5 4z"/>',
    refresh: '<path d="M19.5 11a7.5 7.5 0 00-13.4-4.2L4 9M4.5 13a7.5 7.5 0 0013.4 4.2L20 15"/><path d="M4 4v5h5M20 20v-5h-5"/>',
    magnet: '<path d="M5 4.5h4.5v7a2.5 2.5 0 005 0v-7H19v7a7 7 0 01-14 0z"/><path d="M5 8.5h4.5M14.5 8.5H19"/>',
    resume: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
    bolt: '<path d="M13.5 2.5L5 13.5h6l-1 8 8.5-11h-6z"/>',
    search: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5L20.5 20.5"/>',
    download: '<path d="M12 3.5v11M7.5 10l4.5 4.5 4.5-4.5M4.5 19.5h15"/>',
    audio: '<path d="M4 9.5v5h3.5L12 19V5L7.5 9.5z"/><path d="M15.5 9a4 4 0 010 6M18 6.5a7.5 7.5 0 010 11"/>',
    subtitles: '<rect x="3" y="5" width="18" height="14" rx="3"/><path d="M6.5 13h4M12.5 13h5M6.5 16h7M15.5 16h2"/>',
    share: '<circle cx="6.5" cy="12" r="2.5"/><circle cx="17.5" cy="6.5" r="2.5"/><circle cx="17.5" cy="17.5" r="2.5"/><path d="M8.7 10.8l6.6-3.2M8.7 13.2l6.6 3.2"/>',
    trophy: '<path d="M7.5 4h9v5a4.5 4.5 0 01-9 0z"/><path d="M7.5 6H4.5v1.5a3 3 0 003 3M16.5 6h3v1.5a3 3 0 01-3 3M12 13.5v3.5M8.5 20.5h7M10 17h4"/>',
    trident: '<path d="M12 3v18M7.5 6v4a4.5 4.5 0 009 0V6M5 8.5l2.5-2.5L10 8.5M14 8.5l2.5-2.5L19 8.5M9.5 21h5"/>',
    music: '<path d="M9 18V5.5l10-2V16"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="16.5" cy="16" r="2.5"/>',
    shield: '<path d="M12 3l7.5 3v5.5c0 4.5-3.2 8-7.5 9.5-4.3-1.5-7.5-5-7.5-9.5V6z"/><path d="M9 12l2.2 2.2L15.5 10"/>',
    book: '<path d="M4 5.5A2 2 0 016 3.5h13.5v15H6a2 2 0 00-2 2z"/><path d="M4 20.5a2 2 0 012-2h13.5"/>',
    sparkle: '<path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9z"/><path d="M18.5 15.5l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8z"/>',
    sync: '<path d="M20 12a8 8 0 01-14.3 4.9M4 12a8 8 0 0114.3-4.9"/><path d="M18.5 3v4.2h-4.2M5.5 21v-4.2h4.2"/>',
    bell: '<path d="M6 16.5V11a6 6 0 0112 0v5.5l1.5 2h-15z"/><path d="M10 20.5a2 2 0 004 0"/>',
    snow: '<path d="M12 3v18M4.2 7.5l15.6 9M4.2 16.5l15.6-9"/><path d="M9.5 4.5L12 6.5l2.5-2M9.5 19.5L12 17.5l2.5 2"/>',
    garland: '<path d="M2.5 4.5c3.5 5 15.5 5 19 0"/><path d="M6.5 7.6v1.6M12 8.9v1.6M17.5 7.6v1.6"/><path d="M6.5 9.2c-1.3 1.3-1.6 3.6 0 4.6 1.6-1 1.3-3.3 0-4.6zM12 10.5c-1.3 1.3-1.6 3.6 0 4.6 1.6-1 1.3-3.3 0-4.6zM17.5 9.2c-1.3 1.3-1.6 3.6 0 4.6 1.6-1 1.3-3.3 0-4.6z"/>',
    rain: '<path d="M7 14.5a4.5 4.5 0 01-.6-9 5.5 5.5 0 0110.4 1.5A3.8 3.8 0 0117 14.5z"/><path d="M8 17.5l-1 2.5M12 17.5l-1 2.5M16 17.5l-1 2.5"/>',
    fog: '<path d="M4 8h12M7 12h13M4 16h11M8 20h8"/>',
    adult: '<circle cx="12" cy="12" r="8.5"/><path d="M8 9.5l1.5-1v7"/><path d="M14.8 12a1.7 1.7 0 110-3.4 1.7 1.7 0 010 3.4zm0 0a2 2 0 110 4 2 2 0 010-4z"/>',
    puzzle: '<path d="M9.5 4.5a2 2 0 014 0V6H18v4.5h-1.5a2 2 0 000 4H18V19h-4.5v-1.5a2 2 0 00-4 0V19H5v-4.5h1.5a2 2 0 000-4H5V6h4.5z"/>'
  };

  window.neoIcon = function (name) {
    var body = P[name] || P.puzzle;
    return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" xmlns="http://www.w3.org/2000/svg">' + body + '</svg>';
  };
})();
