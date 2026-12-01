import { useGetDashboardSummary, getGetDashboardSummaryQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { formatFCFA } from "@/lib/format";
import { getPhasesSync } from "@/lib/branding";
import { Bird, AlertTriangle, Check, ClipboardList, ChevronRight } from "lucide-react";
import { Link } from "wouter";
import SaisieRapide from "@/components/saisie-rapide";
import JournalDuJour from "@/components/journal-du-jour";
import { useState } from "react";

type ProchaineVacc = {
  bandeId: number;
  bandeNom: string;
  vaccinId: number;
  vaccinNom: string;
  datePrevue: string;
  enRetard: boolean;
};

type AlerteMortalite = {
  bandeNom: string;
  tauxJour: number;
  seuilApplicable: number;
  date: string;
  ageJours: number;
};

type BandeActiveCard = {
  id: number;
  nom: string;
  dateDeDepart: string;
  statut: string;
  sujetsDepart: number;
  sujetsVivants: number;
  coutProduction: number;
  totalRecettes: number;
  beneficeEstime: number;
  tauxMortalite: number;
  totalDeces: number;
  totalVendus: number;
  ageActuelJours: number | null;
  joursAvantAbattage: number | null;
  dernierPoidsMoyen: number | null;
  dateDernierePesee: string | null;
  ageDernierePesee?: number | null;
  peseeAncienne?: boolean;
  icActuel: number | null;
  icStatus: string | null;
  gmqGrams: number | null;
  mortDernieres24h: number;
};

/** Ligne de vie d'une bande : J1 jusqu'à l'abattage, les phases en tons de vert,
 *  la latérite au-delà de la durée prévue, et un repère sur le jour présent. */
function LigneDeVie({ age, joursRestants }: { age: number; joursRestants: number | null }) {
  const phases = getPhasesSync();
  const finPrevue = joursRestants != null && joursRestants > 0
    ? age + joursRestants
    : phases[2]?.max ?? 45;
  const fin = Math.max(finPrevue, age);
  const segments = phases
    .map((p) => ({ ...p, de: Math.max(p.min, 1), a: Math.min(p.max, fin) }))
    .filter((p) => p.a >= p.de);
  const pos = (j: number) => `${((j - 1) / Math.max(fin - 1, 1)) * 100}%`;
  const depasse = age > finPrevue;
  return (
    <div className="space-y-1">
      <div className="relative py-1" aria-hidden="true">
        <div className="h-1.5 rounded-full overflow-hidden bg-muted flex">
          {segments.map((p) => (
            <div
              key={p.nom}
              style={{ width: `${((p.a - p.de + 1) / fin) * 100}%`, backgroundColor: p.color, opacity: p.min > age ? 0.35 : 1 }}
            />
          ))}
        </div>
        <div
          className={`absolute top-0 bottom-0 w-0.5 -ml-px rounded-full ${depasse ? "bg-warning" : "bg-foreground"}`}
          style={{ left: pos(age) }}
        />
      </div>
      <div className="flex justify-between text-[11px] font-mono tabular-nums text-muted-foreground">
        <span>J1</span>
        <span className={depasse ? "text-warning" : ""}>{depasse ? `Abattage prévu à J${finPrevue}, dépassé` : `Abattage J${finPrevue}`}</span>
      </div>
    </div>
  );
}

function Chiffre({ label, children, ton }: { label: string; children: React.ReactNode; ton?: string }) {
  return (
    <div className="min-w-0">
      <div className="text-xs text-muted-foreground">{label}</div>
      <div className={`text-sm font-medium tabular-nums truncate ${ton ?? ""}`}>{children}</div>
    </div>
  );
}

export default function Dashboard() {
  const { data: summary, isLoading, error } = useGetDashboardSummary();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [journalBande, setJournalBande] = useState<BandeActiveCard | null>(null);

  if (isLoading) return (
    <div className="min-h-[50vh] flex flex-col items-center justify-center gap-3">
      <div className="w-6 h-6 border-2 border-primary/30 border-t-primary rounded-full animate-spin" />
      <span className="text-sm text-muted-foreground">Chargement du tableau de bord…</span>
    </div>
  );
  if (error || !summary) return <div className="text-destructive">Erreur de chargement des données</div>;

  const s = summary as unknown as Record<string, unknown>;
  const prochainesVaccinations = (s.prochainesVaccinations as ProchaineVacc[]) || [];
  const previsions = s.previsions as { coutProductionEstime: number; beneficeProbable: number; dureeMoyenneJours: number } | null;
  const totalRembourse = (s.totalRembourse as number) || 0;
  const alerteMortaliteActive = (s.alerteMortaliteActive as AlerteMortalite | null) || null;
  const alerteSoldeBas = !!s.alerteSoldeBas;
  const seuilSoldeCaisse = (s.seuilSoldeCaisse as number) || 0;
  const bandesActives = (summary.bandesActives as unknown as BandeActiveCard[]) || [];
  const depenses = [...((summary.depensesParCategorie as { categorie: string; montant: number }[]) || [])]
    .filter((d) => d.montant > 0)
    .sort((a, b) => b.montant - a.montant);
  const depenseMax = depenses[0]?.montant || 1;
  const depenseTotal = depenses.reduce((t, d) => t + d.montant, 0);
  const aujourdhui = new Date().toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long", year: "numeric" });

  const markVaccinDone = async (bandeId: number, vaccinId: number) => {
    try {
      const base = import.meta.env.BASE_URL || "/";
      const today = new Date().toISOString().split("T")[0];
      const r = await fetch(`${base}api/bandes/${bandeId}/vaccinations/${vaccinId}`, {
        method: "PUT",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ fait: "oui", dateFait: today }),
      });
      if (!r.ok) throw new Error("Erreur API");
      toast({ title: "Vaccination marquée comme faite" });
      queryClient.invalidateQueries({ queryKey: getGetDashboardSummaryQueryKey() });
    } catch {
      toast({ title: "Erreur lors de la mise à jour", variant: "destructive" });
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Tableau de bord</h1>
        <p className="text-sm text-muted-foreground mt-1 first-letter:uppercase">{aujourdhui}</p>
      </div>

      {(alerteMortaliteActive || alerteSoldeBas || summary.alerteDepassementBudget) && (
        <div className="rounded-xl bg-card border border-card-border divide-y divide-border">
          {alerteMortaliteActive && (
            <div className="px-4 py-3 flex items-start gap-3">
              <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5 text-destructive" aria-hidden="true" />
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium">Mortalité au-dessus du seuil — {alerteMortaliteActive.bandeNom}</p>
                <p className="text-xs mt-0.5 text-muted-foreground tabular-nums">
                  {alerteMortaliteActive.tauxJour} % sur la journée à J{alerteMortaliteActive.ageJours}, le {alerteMortaliteActive.date}, pour un seuil de {alerteMortaliteActive.seuilApplicable} %
                </p>
              </div>
            </div>
          )}
          {alerteSoldeBas && (
            <div className="px-4 py-3 flex items-center gap-3">
              <AlertTriangle className="h-4 w-4 shrink-0 text-warning" aria-hidden="true" />
              <p className="text-sm tabular-nums">
                <span className="font-medium">Caisse sous le seuil</span>
                <span className="text-muted-foreground"> — {formatFCFA(summary.caisseDisponible)} pour un seuil de {formatFCFA(seuilSoldeCaisse)}</span>
              </p>
            </div>
          )}
          {summary.alerteDepassementBudget && (
            <div className="px-4 py-3 flex items-center gap-3">
              <AlertTriangle className="h-4 w-4 shrink-0 text-destructive" aria-hidden="true" />
              <p className="text-sm">
                <span className="font-medium">Construction au-delà du devis</span>
                <span className="text-muted-foreground"> — les dépenses dépassent le budget prévu</span>
              </p>
            </div>
          )}
        </div>
      )}

      <div className="grid gap-4 grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardContent className="p-5">
            <div className="text-sm text-muted-foreground">Caisse disponible</div>
            <div className={`mt-1 text-2xl font-semibold tabular-nums tracking-tight ${alerteSoldeBas ? "text-warning" : ""}`}>{formatFCFA(summary.caisseDisponible)}</div>
            <div className="mt-1 text-xs text-muted-foreground tabular-nums">Seuil {formatFCFA(seuilSoldeCaisse)}</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5">
            <div className="text-sm text-muted-foreground">Total investi</div>
            <div className="mt-1 text-2xl font-semibold tabular-nums tracking-tight">{formatFCFA(summary.totalFinance)}</div>
            <div className="mt-1 text-xs text-muted-foreground tabular-nums">{totalRembourse > 0 ? `${formatFCFA(totalRembourse)} remboursés` : "Rien de remboursé"}</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5">
            <div className="text-sm text-muted-foreground">Dépenses construction</div>
            <div className="mt-1 text-2xl font-semibold tabular-nums tracking-tight">{formatFCFA(summary.totalDepenseConstruction)}</div>
            <div className="mt-1 text-xs text-muted-foreground tabular-nums">Sur {formatFCFA(summary.totalDevis)} au devis</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5">
            <div className="text-sm text-muted-foreground">Bandes actives</div>
            <div className="mt-1 text-2xl font-semibold tabular-nums tracking-tight">{summary.bandesActives.length}</div>
            <div className="mt-1 text-xs text-muted-foreground tabular-nums">Sur {summary.nombreBandes} au total</div>
          </CardContent>
        </Card>
      </div>

      {prochainesVaccinations.length > 0 && (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base font-semibold">Prochaines vaccinations</CardTitle>
          </CardHeader>
          <CardContent className="pt-0">
            <div className="divide-y divide-border">
              {prochainesVaccinations.map((v, i) => (
                <div key={i} className="flex items-center justify-between py-2.5 text-sm gap-3">
                  <div className="min-w-0 flex-1 truncate">
                    <span className="font-medium">{v.vaccinNom}</span>
                    <span className="text-muted-foreground ml-2">{v.bandeNom}</span>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <span className={`text-xs tabular-nums ${v.enRetard ? "text-destructive" : "text-muted-foreground"}`}>
                      {v.enRetard ? "En retard · " : ""}{v.datePrevue}
                    </span>
                    <Button
                      size="sm"
                      variant="outline"
                      className="h-8 px-2.5 text-xs gap-1"
                      onClick={() => markVaccinDone(v.bandeId, v.vaccinId)}
                    >
                      <Check className="h-3.5 w-3.5" aria-hidden="true" /> Fait aujourd'hui
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      <SaisieRapide />

      <div className="grid gap-6 lg:grid-cols-3 items-start">
        <Card className="lg:col-span-2">
          <CardHeader className="pb-2">
            <CardTitle className="text-base font-semibold">Bandes en cours</CardTitle>
          </CardHeader>
          <CardContent className="pt-0">
            {bandesActives.length > 0 ? (
              <div className="divide-y divide-border">
                {bandesActives.map((bande) => {
                  const icTon = bande.icStatus === "bon" ? "text-success"
                    : bande.icStatus === "moyen" ? "text-warning"
                    : bande.icStatus === "mauvais" ? "text-destructive"
                    : "";
                  return (
                    <div key={bande.id} className="py-4 first:pt-2 last:pb-1 space-y-3">
                      <div className="flex items-center justify-between gap-3">
                        <Link href={`/bandes/${bande.id}`} className="group flex items-center gap-2 min-w-0 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                          <span className="font-semibold truncate group-hover:underline underline-offset-4">{bande.nom}</span>
                          {bande.ageActuelJours != null && <span className="jour">J{bande.ageActuelJours}</span>}
                          <ChevronRight className="h-4 w-4 text-muted-foreground shrink-0" aria-hidden="true" />
                        </Link>
                        <Button
                          size="sm"
                          variant="outline"
                          className="h-8 gap-1.5 shrink-0"
                          data-testid={`button-saisir-journee-${bande.id}`}
                          onClick={() => setJournalBande(bande)}
                        >
                          <ClipboardList className="h-4 w-4" aria-hidden="true" />
                          Saisir la journée
                        </Button>
                      </div>

                      {bande.ageActuelJours != null && (
                        <LigneDeVie age={bande.ageActuelJours} joursRestants={bande.joursAvantAbattage} />
                      )}

                      <div className="grid grid-cols-3 sm:grid-cols-6 gap-x-4 gap-y-3">
                        <Chiffre label="Sujets">{bande.sujetsVivants.toLocaleString("fr-FR")}</Chiffre>
                        <Chiffre label="Mortalité" ton={bande.tauxMortalite > 5 ? "text-destructive" : ""}>
                          {bande.tauxMortalite} %
                          {bande.mortDernieres24h > 0 && <span className="text-xs text-destructive ml-1">+{bande.mortDernieres24h} en 24 h</span>}
                        </Chiffre>
                        <Chiffre label="Poids">
                          {bande.dernierPoidsMoyen != null ? `${Math.round(bande.dernierPoidsMoyen)} g` : "—"}
                          {bande.peseeAncienne && bande.ageDernierePesee != null && (
                            <span className="text-xs text-warning ml-1">à J{bande.ageDernierePesee}</span>
                          )}
                          {bande.gmqGrams != null && <span className="text-xs text-muted-foreground ml-1">{bande.gmqGrams} g/j</span>}
                        </Chiffre>
                        <Chiffre label="IC" ton={icTon}>{bande.icActuel != null ? bande.icActuel : "—"}</Chiffre>
                        <Chiffre label="Coût prod.">{formatFCFA(bande.coutProduction)}</Chiffre>
                        <Chiffre label="Recettes">{formatFCFA(bande.totalRecettes)}</Chiffre>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="text-center py-10 text-muted-foreground">
                <Bird className="h-8 w-8 mx-auto mb-3 opacity-40" aria-hidden="true" />
                <p className="text-sm">Aucune bande en cours</p>
              </div>
            )}
          </CardContent>
        </Card>

        <div className="space-y-6">
          {previsions && (
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-base font-semibold">Prochaine bande</CardTitle>
                <p className="text-xs text-muted-foreground">Estimé d'après les bandes terminées</p>
              </CardHeader>
              <CardContent className="pt-0">
                <dl className="divide-y divide-border text-sm">
                  <div className="flex justify-between py-2">
                    <dt className="text-muted-foreground">Coût de production</dt>
                    <dd className="font-medium tabular-nums">{formatFCFA(previsions.coutProductionEstime)}</dd>
                  </div>
                  <div className="flex justify-between py-2">
                    <dt className="text-muted-foreground">Bénéfice probable</dt>
                    <dd className={`font-medium tabular-nums ${previsions.beneficeProbable >= 0 ? "text-success" : "text-destructive"}`}>{formatFCFA(previsions.beneficeProbable)}</dd>
                  </div>
                  <div className="flex justify-between py-2">
                    <dt className="text-muted-foreground">Durée moyenne</dt>
                    <dd className="font-medium tabular-nums">{previsions.dureeMoyenneJours} jours</dd>
                  </div>
                </dl>
              </CardContent>
            </Card>
          )}

          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-base font-semibold">Dépenses des bandes</CardTitle>
              {depenseTotal > 0 && <p className="text-xs text-muted-foreground tabular-nums">{formatFCFA(depenseTotal)} au total, par catégorie</p>}
            </CardHeader>
            <CardContent className="pt-0">
              {depenses.length > 0 ? (
                <ul className="space-y-2.5" aria-label="Dépenses par catégorie">
                  {depenses.map((d, i) => (
                    <li key={d.categorie} className="space-y-1">
                      <div className="flex justify-between gap-3 text-sm">
                        <span className="first-letter:uppercase truncate">{d.categorie === "main_oeuvre" ? "Main-d'œuvre" : d.categorie.replace(/_/g, " ")}</span>
                        <span className="tabular-nums text-muted-foreground">{formatFCFA(d.montant)}</span>
                      </div>
                      <div className="h-1 rounded-full bg-muted overflow-hidden">
                        <div
                          className={`h-full rounded-full ${i === 0 ? "bg-primary" : "bg-foreground/25"}`}
                          style={{ width: `${(d.montant / depenseMax) * 100}%` }}
                        />
                      </div>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="py-6 text-center text-sm text-muted-foreground">Aucune dépense enregistrée</p>
              )}
            </CardContent>
          </Card>
        </div>
      </div>


      {journalBande && (
        <JournalDuJour
          bande={{
            id: journalBande.id,
            nom: journalBande.nom,
            dateDeDepart: journalBande.dateDeDepart,
            statut: journalBande.statut,
          }}
          open={!!journalBande}
          onOpenChange={(o) => { if (!o) setJournalBande(null); }}
          onSuccess={() => {
            queryClient.invalidateQueries({ queryKey: getGetDashboardSummaryQueryKey() });
          }}
        />
      )}
    </div>
  );
}
