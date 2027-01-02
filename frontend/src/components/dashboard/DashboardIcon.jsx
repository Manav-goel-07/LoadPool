const paths = {
  home: "M3 10 12 3l9 7v10H3z M9 20v-7h6v7",
  plus: "M12 4v16 M4 12h16",
  box: "m3 7 9-4 9 4v10l-9 4-9-4z M3 7l9 5 9-5 M12 12v9",
  layers: "m3 8 9-5 9 5-9 5z M3 12l9 5 9-5 M3 16l9 5 9-5",
  route: "M6 6h10a4 4 0 0 1 0 8H8a4 4 0 0 0 0 8 M6 3a3 3 0 1 0 0 6 3 3 0 0 0 0-6",
  bid: "M4 5h16v12H9l-5 4z M8 9h8 M8 13h5",
  truck: "M2 6h13v11H2z M15 10h4l3 4v3h-7 M5 18a2 2 0 1 0 4 0 2 2 0 0 0-4 0 M16 18a2 2 0 1 0 4 0 2 2 0 0 0-4 0",
  receipt: "M5 3h14v18l-3-2-4 2-4-2-3 2z M8 8h8 M8 12h8",
  wallet: "M3 6h17v14H3z M3 6l13-3v3 M15 11h6v5h-6z",
  user: "M12 3a4 4 0 1 0 0 8 4 4 0 0 0 0-8 M4 21v-3a8 8 0 0 1 16 0v3",
  settings: "M12 3v3 M12 18v3 M3 12h3 M18 12h3 M5 5l2 2 M17 17l2 2 M19 5l-2 2 M7 17l-2 2 M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8",
  menu: "M3 6h18 M3 12h18 M3 18h18",
  close: "m5 5 14 14 M19 5 5 19"
};
export default function DashboardIcon({ name, size = 20 }) {
  return <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d={paths[name]} /></svg>;
}
