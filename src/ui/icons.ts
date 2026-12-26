const paths={
  play:'M6 3.5 20 12 6 20.5Z',
  resume:'M3 9A9 9 0 1 1 4 17M3 4v5h5M12 7v5l4 2',
  garage:'M2 20V8l10-5 10 5v12M6 20V10h12v10M6 14h12M6 18h12',
  settings:'M9.8 2h4.4l.6 2.7 2 .9L19 4.3l3 3.4-1.6 2.2.1 2.4 2.1 1.9-1.9 4-2.8-.5-1.7 1.5-.2 2.8h-5l-.6-2.7-2.4-.9-2.3 1.2-3-3.3 1.5-2.2-.1-2.2L2 9.6l1.9-3.9 2.8.4 2-1.5Z M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z',
  guide:'M3 4.5h6l3 2 3-2h6v15h-6l-3 1.5-3-1.5H3ZM12 6.5V21M6.5 9h2M6.5 13h2m7-4h2m-2 4h2',
  info:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM12 11v6m0-11v1',
  arrow:'M3 12h17m-6-6 6 6-6 6',
  chev:'m9 6 6 6-6 6',
  right:'m5 5 7 7-7 7m8-14 7 7-7 7',
  left:'M21 12H4m6 6-6-6 6-6',
  cross:'M5 5l14 14M19 5 5 19',
  volume:'M3 9h4l5-5v16l-5-5H3ZM16 8q4 4 0 8M19 5q7 7 0 14',
  muted:'M3 9h4l5-5v16l-5-5H3ZM16 9l6 6m0-6-6 6',
  expand:'M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6',
  collapse:'M9 3v6H3m18 0h-6V3m0 18v-6h6M3 15h6v6',
  save:'m5 3 14 0 2 3v15H3V3ZM7 3v6h10V3M7 21v-8h10v8',
  check:'m4 12 5.5 6L21 6',
  lock:'M5 10h14v11H5ZM8 10V7a4 4 0 0 1 8 0v3m-4 5v2',
  warehouse:'M3 8l9-5 9 5v9l-9 5-9-5ZM3 8l9 5 9-5m-9 5v9M7 6l9 5',
  shop:'M3 10 5 3h14l2 7a3 3 0 0 1-6 0 3 3 0 0 1-6 0 3 3 0 0 1-6 0ZM5 13v8h14v-8m-9 8v-5h4v5',
  service:'M21 7a6 6 0 0 1-7.7 6L6 20.3a2.34 2.34 0 0 1-3.3-3.3l7.4-7.3A6 6 0 0 1 17 2l-3.7 3.9 4.2 4.1L21 7Z',
  tune:'M3 6h8m4 0h6M3 12h3m4 0h11M3 18h12m4 0h2M11 4h4v4h-4ZM6 10h4v4H6ZM15 16h4v4h-4Z',
  tasks:'M7 4H4v17h16V4h-3M8 2h8v5H8ZM8 12l2 2 5-4m-7 7h8',
  map:'m3 5 6-2 6 3 6-2v15l-6 2-6-3-6 2ZM9 3v15M15 6v15',
  scan:'M21 12a9 9 0 1 1-4-7.5M17 12a5 5 0 1 1-5-5m0 5 8-9M12 12v.1',
  drive:'M3 16a9 9 0 1 1 18 0l-2 3H5ZM12 16l5-7M6 11l1 1m5-5v1m-1 8h2',
  shell:'M12 2 3 6v5c0 6 6 10 9 11 3-1 9-5 9-11V6ZM12 6v12',
  cell:'m14 2-11 12h8l-1 8L21 9h-8Z',
  cargo:'M4 8h16v13H4ZM8 8V4h8v4M4 13h16M8 11v4m8-4v4',
  pulse:'M18 12a6 6 0 1 1-12 0 6 6 0 1 1 12 0ZM21 8l-4-5H7L3 8m0 8 4 5h10l4-5M12 9v6m-3-3h6',
  pin:'M19 9c0 6-7 13-7 13S5 15 5 9a7 7 0 0 1 14 0ZM15 9a3 3 0 1 1-6 0 3 3 0 1 1 6 0Z',
  exit:'M12 3H4v18h8m-1-9h11m-5-5 5 5-5 5',
  signal:'M8 5q-8 7 0 14m8 0q8-7 0-14M5 2q-10 10 0 20m14 0q10-10 0-20M14 12a2 2 0 1 1-4 0 2 2 0 1 1 4 0Zm-2 2v7',
  clock:'M20 13a8 8 0 1 1-16 0 8 8 0 1 1 16 0ZM12 9v4l3 2M9 2h6m-3 0v3m6 2 2-2',
  kit:'M3 7h18v14H3ZM8 7V3h8v4m-4 4v6m-3-3h6',
  route:'M2 17c4-5 9 3 13-2s-6-9 0-11h6M18 1l3 3-3 3M7 18a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z',
  rotate:'M12 17c-6 0-10-2-10-5s4-5 10-5 10 2 10 5c0 2-1 3-4 4m-9-2 3 3-3 3',
  shuffle:'M3 6h3c6 0 6 12 12 12h3m-3-3 3 3-3 3M3 18h3c2 0 3-2 4-4m4-5q1-3 4-3h3m-3-3 3 3-3 3',
  reset:'M4 9a9 9 0 1 1 0 7m0-13v6h6',
  mouse:'M12 2a7 7 0 0 0-7 7v6a7 7 0 0 0 14 0V9a7 7 0 0 0-7-7ZM12 3v7M5 10h14',
  alert:'M12 3 2 21h20ZM12 10v4m0 3v1',
  pause:'M7 5h3v14H7Zm7 0h3v14h-3Z',
  plus:'M12 4v16M4 12h16'
} as const
export type Icon=keyof typeof paths
export function icon(key:Icon,size=20,fill=false){
  return `<svg width="${size}" height="${size}" class="icon" viewBox="0 0 24 24" fill="${fill?'currentColor':'none'}" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${paths[key]}"/></svg>`
}
export function symbol(){
  return `<svg class="brand-symbol" viewBox="0 0 46 42" fill="currentColor" aria-hidden="true">
  <path d="M1 4h12l-5 8H1zM16 4h29l-5 8H11zM1 15h35l-4 7H1zM1 25h7l5 8H1zM11 25h21l8 12H19z"/>
  <path d="M38 16h7v16l-9-13z" opacity=".6"/></svg>`
}
export function iconButton(act:string,key:Icon,label:string,cls=''){
  return `<button class="icon-btn ${cls}" data-act="${act}" title="${label}" aria-label="${label}">${icon(key,20)}</button>`
}
