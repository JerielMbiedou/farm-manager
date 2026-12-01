// Couleurs des graphiques, tirées des jetons de index.css.
// Le vert de la ferme mène ; ses tons clairs suivent ; la latérite ne sert
// qu'à une série qui doit trancher (pertes, décès, dépassement).

export const VERT = "#1E7B34";
export const LATERITE = "#9E4A1A";
export const NEUTRE = "#A1A1A6";
export const GRILLE = "hsl(var(--border))";

/** Séries ordonnées : tons de vert, puis gris neutres. */
export const SERIES = [
  "#1E7B34", // vert de la ferme
  "#4E9A63",
  "#8DBF99",
  "#BFD9C5",
  "#8E8E93",
  "#AEAEB2",
  "#C7C7CC",
  "#D1D1D6",
];

export const serie = (i: number) => SERIES[i % SERIES.length];
