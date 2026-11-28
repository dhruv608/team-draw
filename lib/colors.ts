// same team colours as the draw screen (public/stage.js)
const COLORS = ["#ff6b5e", "#ff9f43", "#ffd400", "#7bd88f", "#2ec4b6", "#4da3ff", "#8c9bff", "#c084fc", "#ff7eb6", "#d4d4d4"];
export const teamColor = (i: number) => COLORS[i] ?? `hsl(${(i * 47) % 360} 80% 65%)`;
