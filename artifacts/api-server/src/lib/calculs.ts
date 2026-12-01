// Formules de gestion d'une bande, en un seul endroit.
// La fiche d'une bande, le tableau de bord, la comparaison et la trésorerie
// les appellent toutes, pour qu'un même chiffre soit identique partout.

import { eq } from "drizzle-orm";
import {
  db,
  chargesFixesTable,
  chargesFixesPersonnaliseesTable,
  bandeActifsTable,
  actifsTable,
} from "@workspace/db";
import { getParam } from "./parametres";

/** Poids d'un poussin d'un jour, point de départ du gain de poids. */
export const POIDS_POUSSIN_G = 40;

/** Montant imputé à une bande pour un actif : un montant fixe s'il est saisi,
 *  sinon valeur × fraction utilisée × taux d'amortissement annuel. */
export function montantAlloue(a: { montantFixe?: string | null; fraction: string; valeur: string; taux: string }): number {
  if (a.montantFixe !== null && a.montantFixe !== undefined && a.montantFixe !== "") {
    const fixe = parseFloat(a.montantFixe);
    if (Number.isFinite(fixe)) return fixe;
  }
  return parseFloat(a.valeur) * parseFloat(a.fraction) * (parseFloat(a.taux) / 100);
}

export type ChargesFixes = {
  valeurPerdueMateriel: number;
  imprevus: number;
  loyer: number;
  chargesPersonnalisees: number;
  amortissementActifs: number;
  total: number;
};

/**
 * Charges fixes d'une bande, les cinq composantes :
 *  - dépréciation du matériel : valeur du matériel × taux de dépréciation
 *  - imprévus : dépenses de la bande × taux d'imprévus
 *  - loyer
 *  - charges personnalisées saisies sur la bande
 *  - amortissement des actifs alloués à la bande
 */
export async function chargesFixesBande(
  bande: { id: number; valeurMaterielFixe: string },
  totalDepenses: number,
): Promise<ChargesFixes> {
  const tauxDepreciation = await getParam("taux_depreciation_materiel", 10);
  const tauxImprevus = await getParam("taux_imprevus", 5);

  const valeurPerdueMateriel = parseFloat(bande.valeurMaterielFixe || "0") * (tauxDepreciation / 100);
  const imprevus = totalDepenses * (tauxImprevus / 100);

  const loyerRows = await db.select().from(chargesFixesTable).where(eq(chargesFixesTable.bandeId, bande.id));
  const loyer = loyerRows.length > 0 ? parseFloat(loyerRows[0].loyer) : 0;

  const custom = await db
    .select()
    .from(chargesFixesPersonnaliseesTable)
    .where(eq(chargesFixesPersonnaliseesTable.bandeId, bande.id));
  const chargesPersonnalisees = custom.reduce((s, c) => s + parseFloat(c.montant ?? "0"), 0);

  const allocs = await db
    .select({
      fraction: bandeActifsTable.fractionUtilisee,
      montantFixe: bandeActifsTable.montantFixe,
      valeur: actifsTable.valeur,
      taux: actifsTable.tauxAmortissementAnnuel,
    })
    .from(bandeActifsTable)
    .innerJoin(actifsTable, eq(bandeActifsTable.actifId, actifsTable.id))
    .where(eq(bandeActifsTable.bandeId, bande.id));
  const amortissementActifs = allocs.reduce((s, a) => s + montantAlloue(a), 0);

  return {
    valeurPerdueMateriel,
    imprevus,
    loyer,
    chargesPersonnalisees,
    amortissementActifs,
    total: valeurPerdueMateriel + imprevus + loyer + chargesPersonnalisees + amortissementActifs,
  };
}

/** Date du jour en heure locale, au format AAAA-MM-JJ. */
export function aujourdhuiISO(now: Date = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/** Âge d'une bande en jours : le jour d'arrivée des poussins est J1. */
export function ageEnJours(dateDeDepart: string, jusquA: Date = new Date()): number {
  const debut = new Date(dateDeDepart + "T00:00:00");
  const fin = new Date(jusquA.getFullYear(), jusquA.getMonth(), jusquA.getDate());
  return Math.max(1, Math.floor((fin.getTime() - debut.getTime()) / 86_400_000) + 1);
}

/** Date (AAAA-MM-JJ) correspondant au jour J d'une bande, J1 étant la date de départ. */
export function dateDuJour(dateDeDepart: string, jour: number): string {
  const d = new Date(dateDeDepart + "T00:00:00");
  d.setDate(d.getDate() + jour - 1);
  return aujourdhuiISO(d);
}

/**
 * Indice de consommation : kg d'aliment consommés par kg de poids vif gagné.
 * Le gain compte tous les sujets nourris jusqu'à la dernière pesée, vendus
 * compris (ils ont mangé l'aliment) : (poids moyen − poids du poussin) × (départ − décès).
 */
export function indiceConsommation(totalAlimentKg: number, poidsMoyenG: number, sujetsNourris: number): number | null {
  const gainKg = (Math.max(0, poidsMoyenG - POIDS_POUSSIN_G) / 1000) * sujetsNourris;
  if (gainKg <= 0 || totalAlimentKg <= 0) return null;
  return Math.round((totalAlimentKg / gainKg) * 100) / 100;
}

export async function statutIC(ic: number | null): Promise<"bon" | "moyen" | "mauvais" | null> {
  if (ic == null) return null;
  const icBon = await getParam("ic_bon", 1.8);
  const icMoyen = await getParam("ic_moyen", 2.2);
  if (ic < icBon) return "bon";
  if (ic <= icMoyen) return "moyen";
  return "mauvais";
}

/** Au-delà de ce nombre de jours sans pesée, le poids n'est plus celui des
 *  oiseaux : IC, gain quotidien et coût par kg vif ne sont plus affichés. */
export const PESEE_VALIDE_JOURS = 7;

/** Une pesée faite à l'âge `agePesee` décrit-elle encore une bande âgée de `ageActuel` ? */
export function peseeRecente(agePesee: number, ageActuel: number): boolean {
  return ageActuel - agePesee <= PESEE_VALIDE_JOURS;
}

/** Aliment consommé jusqu'à une date incluse : l'IC rapporte l'aliment mangé
 *  jusqu'au jour de la pesée au poids mesuré ce jour-là. */
export function alimentJusquA(rows: { date: string; quantiteKg: string }[], date: string): number {
  return rows.filter((r) => r.date <= date).reduce((s, r) => s + parseFloat(r.quantiteKg), 0);
}
