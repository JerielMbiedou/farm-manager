import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { AlertTriangle, Camera, Loader2, Trash2 } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { formatFCFA } from "@/lib/format";

// Lecture d'une photo de fiches de vente manuscrites (« Sortie N », date,
// Quantité × Prix unitaire = Prix total). L'IA propose les lignes ; la personne
// vérifie, corrige et choisit ce qui est enregistré dans la bande.

type LigneLue = {
  quantite: number | null;
  prixUnitaire: number | null;
  prixTotalLu: number | null;
  ecartLigne: boolean;
  dejaSaisie: boolean;
};

type FicheLue = {
  date: string | null;
  lignes: LigneLue[];
  totalGeneralLu: number | null;
  totalCalcule: number;
  ecartTotal: boolean;
  sortieLue: number | null;
  quantiteCalculee: number;
  ecartSortie: boolean;
  avantDepart: boolean;
};

type Ligne = {
  quantite: string;
  prixUnitaire: string;
  prixTotalLu: number | null;
  dejaSaisie: boolean;
  retenue: boolean;
};

type Fiche = {
  date: string;
  sortieLue: number | null;
  totalGeneralLu: number | null;
  lignes: Ligne[];
};

const nombre = (s: string) => {
  const n = Number(s.replace(/\s/g, "").replace(",", "."));
  return Number.isFinite(n) ? n : NaN;
};

export default function ScanVentes({
  bandeId,
  sujetsRestants,
  onImported,
}: {
  bandeId: number;
  sujetsRestants: number;
  onImported: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [etape, setEtape] = useState<"photo" | "lecture" | "verification">("photo");
  const [apercu, setApercu] = useState<string | null>(null);
  const [fiches, setFiches] = useState<Fiche[]>([]);
  const [erreur, setErreur] = useState<string | null>(null);
  const [enregistrement, setEnregistrement] = useState(false);
  const fichier = useRef<HTMLInputElement>(null);
  const { toast } = useToast();
  const base = import.meta.env.BASE_URL || "/";

  function reinitialiser() {
    setEtape("photo");
    setApercu(null);
    setFiches([]);
    setErreur(null);
    setEnregistrement(false);
  }

  async function lire(file: File) {
    if (!file.type.startsWith("image/")) {
      setErreur("Choisissez une photo (JPG ou PNG)");
      return;
    }
    const dataUrl: string = await new Promise((resolve, reject) => {
      const r = new FileReader();
      r.onload = () => resolve(r.result as string);
      r.onerror = reject;
      r.readAsDataURL(file);
    });
    setApercu(dataUrl);
    setErreur(null);
    setEtape("lecture");
    try {
      const resp = await fetch(`${base}api/bandes/${bandeId}/parse-ventes`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ imageBase64: dataUrl.split(",")[1], mimeType: file.type }),
      });
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok) throw new Error(data.error || "Lecture impossible");
      const lues: FicheLue[] = data.fiches || [];
      if (lues.length === 0) throw new Error("Aucune fiche de vente reconnue sur la photo");
      setFiches(
        lues.map((f) => ({
          date: f.date ?? "",
          sortieLue: f.sortieLue,
          totalGeneralLu: f.totalGeneralLu,
          lignes: f.lignes.map((l) => ({
            quantite: l.quantite != null ? String(l.quantite) : "",
            prixUnitaire: l.prixUnitaire != null ? String(l.prixUnitaire) : "",
            prixTotalLu: l.prixTotalLu,
            dejaSaisie: l.dejaSaisie,
            // Une ligne déjà enregistrée n'est pas reprise par défaut.
            retenue: !l.dejaSaisie,
          })),
        })),
      );
      setEtape("verification");
    } catch (e: any) {
      setErreur(e.message || "Lecture impossible");
      setEtape("photo");
    }
  }

  const majFiche = (fi: number, patch: Partial<Fiche>) =>
    setFiches((fs) => fs.map((f, i) => (i === fi ? { ...f, ...patch } : f)));
  const majLigne = (fi: number, li: number, patch: Partial<Ligne>) =>
    setFiches((fs) => fs.map((f, i) => (i === fi ? { ...f, lignes: f.lignes.map((l, j) => (j === li ? { ...l, ...patch } : l)) } : f)));
  const supprimerLigne = (fi: number, li: number) =>
    setFiches((fs) => fs.map((f, i) => (i === fi ? { ...f, lignes: f.lignes.filter((_, j) => j !== li) } : f)));

  const ligneValide = (l: Ligne) => Number.isInteger(nombre(l.quantite)) && nombre(l.quantite) > 0 && nombre(l.prixUnitaire) > 0;
  const retenues = fiches.flatMap((f) =>
    f.lignes.filter((l) => l.retenue).map((l) => ({ date: f.date, ligne: l })),
  );
  const invalides = retenues.filter(({ date, ligne }) => !date || !ligneValide(ligne));
  const sujetsRetenus = retenues.reduce((s, r) => s + (nombre(r.ligne.quantite) || 0), 0);
  const montantRetenu = retenues.reduce((s, r) => s + (nombre(r.ligne.quantite) || 0) * (nombre(r.ligne.prixUnitaire) || 0), 0);
  const depasse = sujetsRetenus > sujetsRestants;

  async function enregistrer() {
    if (retenues.length === 0 || invalides.length > 0) return;
    setEnregistrement(true);
    try {
      const resp = await fetch(`${base}api/bandes/${bandeId}/import-ventes`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ventes: retenues.map(({ date, ligne }) => ({
            date,
            quantiteVendue: nombre(ligne.quantite),
            prixUnitaire: nombre(ligne.prixUnitaire),
          })),
        }),
      });
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok) throw new Error(data.error || data.message || "Enregistrement impossible");
      toast({ title: `${data.importees} ventes enregistrées`, description: `${data.sujets} sujets, ${formatFCFA(data.montant)}` });
      onImported();
      setOpen(false);
      reinitialiser();
    } catch (e: any) {
      toast({ title: "Enregistrement impossible", description: e.message, variant: "destructive" });
      setEnregistrement(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={(o) => { setOpen(o); if (!o) reinitialiser(); }}>
      <DialogTrigger asChild>
        <Button size="sm" variant="outline" className="gap-2" data-testid="button-scan-ventes">
          <Camera className="h-4 w-4" aria-hidden="true" /> Scanner une fiche de ventes
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Fiche de ventes</DialogTitle>
          <DialogDescription>
            Photographiez les feuilles de sortie à plat. Chaque ligne lue devient une vente ; vérifiez-la avant d'enregistrer.
          </DialogDescription>
        </DialogHeader>

        {etape === "photo" && (
          <div className="space-y-3">
            <button
              type="button"
              onClick={() => fichier.current?.click()}
              className="w-full rounded-xl border border-dashed border-foreground/20 bg-muted/50 hover:bg-muted transition-colors px-6 py-10 text-center"
            >
              <Camera className="h-6 w-6 mx-auto text-muted-foreground" aria-hidden="true" />
              <div className="mt-2 text-sm font-medium">Prendre ou choisir une photo</div>
              <div className="text-xs text-muted-foreground mt-1">Plusieurs fiches sur une même photo, c'est possible</div>
            </button>
            <input
              ref={fichier}
              type="file"
              accept="image/*"
              capture="environment"
              className="hidden"
              onChange={(e) => { const f = e.target.files?.[0]; if (f) lire(f); e.target.value = ""; }}
            />
            {erreur && <p className="text-sm text-destructive">{erreur}</p>}
          </div>
        )}

        {etape === "lecture" && (
          <div className="flex items-center gap-4 py-6">
            {apercu && <img src={apercu} alt="" className="h-24 w-16 object-cover rounded-md" />}
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> Lecture des fiches…
            </div>
          </div>
        )}

        {etape === "verification" && (
          <div className="space-y-6">
            {fiches.map((f, fi) => {
              const quantite = f.lignes.reduce((s, l) => s + (nombre(l.quantite) || 0), 0);
              const total = f.lignes.reduce((s, l) => s + (nombre(l.quantite) || 0) * (nombre(l.prixUnitaire) || 0), 0);
              const ecartSortie = f.sortieLue != null && f.sortieLue !== quantite;
              const ecartTotal = f.totalGeneralLu != null && Math.abs(f.totalGeneralLu - total) >= 1;
              return (
                <section key={fi} className="rounded-xl border border-border overflow-hidden">
                  <div className="flex flex-wrap items-center gap-3 px-4 py-3 bg-muted/50 border-b border-border">
                    <span className="text-sm font-semibold">Sortie {f.sortieLue ?? "—"}</span>
                    <Input
                      type="date"
                      value={f.date}
                      onChange={(e) => majFiche(fi, { date: e.target.value })}
                      className="h-8 w-40"
                      aria-label="Date de la vente"
                    />
                    <span className="ml-auto text-sm tabular-nums text-muted-foreground">
                      {quantite} sujets · {formatFCFA(total)}
                    </span>
                  </div>

                  <table className="w-full text-sm">
                    <thead>
                      <tr className="text-xs text-muted-foreground">
                        <th className="w-10 px-4 py-2 text-left font-medium"><span className="sr-only">Retenir</span></th>
                        <th className="px-2 py-2 text-left font-medium">Quantité</th>
                        <th className="px-2 py-2 text-left font-medium">Prix unitaire</th>
                        <th className="px-2 py-2 text-right font-medium">Total</th>
                        <th className="w-10 px-2" />
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {f.lignes.map((l, li) => {
                        const calcule = (nombre(l.quantite) || 0) * (nombre(l.prixUnitaire) || 0);
                        const ecart = l.prixTotalLu != null && Math.abs(calcule - l.prixTotalLu) >= 1;
                        return (
                          <tr key={li} className={l.retenue ? "" : "opacity-50"}>
                            <td className="px-4 py-1.5">
                              <Checkbox
                                checked={l.retenue}
                                onCheckedChange={(v) => majLigne(fi, li, { retenue: v === true })}
                                aria-label="Retenir cette ligne"
                              />
                            </td>
                            <td className="px-2 py-1.5">
                              <Input inputMode="numeric" value={l.quantite} onChange={(e) => majLigne(fi, li, { quantite: e.target.value })} className="h-8 w-20 tabular-nums" aria-label="Quantité" />
                            </td>
                            <td className="px-2 py-1.5">
                              <Input inputMode="numeric" value={l.prixUnitaire} onChange={(e) => majLigne(fi, li, { prixUnitaire: e.target.value })} className="h-8 w-28 tabular-nums" aria-label="Prix unitaire" />
                            </td>
                            <td className="px-2 py-1.5 text-right tabular-nums">
                              <div>{formatFCFA(calcule)}</div>
                              {ecart && <div className="text-xs text-warning">fiche : {formatFCFA(l.prixTotalLu!)}</div>}
                              {l.dejaSaisie && <div className="text-xs text-muted-foreground">déjà enregistrée</div>}
                            </td>
                            <td className="px-2 py-1.5">
                              <Button type="button" variant="ghost" size="icon" className="h-8 w-8 text-muted-foreground" onClick={() => supprimerLigne(fi, li)} aria-label="Retirer la ligne">
                                <Trash2 className="h-4 w-4" />
                              </Button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>

                  {(ecartSortie || ecartTotal || !f.date) && (
                    <div className="px-4 py-3 border-t border-border space-y-1 text-xs text-warning">
                      {!f.date && <p className="flex gap-1.5"><AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />Date illisible : saisissez-la</p>}
                      {ecartSortie && (
                        <p className="flex gap-1.5"><AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                          L'en-tête dit {f.sortieLue} sujets, les lignes en font {quantite}
                        </p>
                      )}
                      {ecartTotal && (
                        <p className="flex gap-1.5"><AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                          Total écrit {formatFCFA(f.totalGeneralLu!)}, total recalculé {formatFCFA(total)}
                        </p>
                      )}
                    </div>
                  )}
                </section>
              );
            })}

            <div className="flex flex-wrap items-center gap-3 border-t border-border pt-4">
              <div className="text-sm tabular-nums">
                <span className="font-medium">{retenues.length} ventes</span>
                <span className="text-muted-foreground"> · {sujetsRetenus} sujets · {formatFCFA(montantRetenu)}</span>
                {depasse && (
                  <div className="text-xs text-warning mt-0.5">
                    Plus que les {sujetsRestants} sujets restants dans la bande
                  </div>
                )}
                {invalides.length > 0 && (
                  <div className="text-xs text-destructive mt-0.5">
                    {invalides.length} ligne{invalides.length > 1 ? "s" : ""} sans date, quantité ou prix valide
                  </div>
                )}
              </div>
              <div className="ml-auto flex gap-2">
                <Button variant="outline" onClick={reinitialiser}>Autre photo</Button>
                <Button onClick={enregistrer} disabled={enregistrement || retenues.length === 0 || invalides.length > 0}>
                  {enregistrement ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : null}
                  Enregistrer les ventes
                </Button>
              </div>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
