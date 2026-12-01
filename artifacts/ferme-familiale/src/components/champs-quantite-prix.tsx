import { useEffect, useState } from "react";
import type { UseFormReturn } from "react-hook-form";
import { FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { formatFCFA } from "@/lib/format";

// Quantité et prix d'une dépense, saisis de l'une de deux façons :
//  - « Prix unitaire » : quantité × prix unitaire, le total se calcule ;
//  - « Montant total » : quantité et total payé, le prix unitaire se calcule
//    (total ÷ quantité, arrondi au centime, puisque c'est lui qui est enregistré).

type Mode = "unitaire" | "total";

export function ChampsQuantitePrix({
  form,
  libelleQuantite = "Quantité",
}: {
  form: UseFormReturn<any>;
  libelleQuantite?: string;
}) {
  const [mode, setMode] = useState<Mode>("unitaire");
  const [total, setTotal] = useState("");

  const quantite = Number(form.watch("quantite") || 0);
  const prixUnitaire = Number(form.watch("prixUnitaire") || 0);
  const totalSaisi = Number(String(total).replace(/\s/g, "").replace(",", "."));

  // En mode total, le prix unitaire suit la quantité et le total saisis.
  useEffect(() => {
    if (mode !== "total") return;
    if (quantite > 0 && Number.isFinite(totalSaisi) && totalSaisi >= 0) {
      const pu = Math.round((totalSaisi / quantite) * 100) / 100;
      form.setValue("prixUnitaire", pu, { shouldValidate: true, shouldDirty: true });
    }
  }, [mode, quantite, totalSaisi, form]);

  const basculer = (m: Mode) => {
    if (m === mode) return;
    if (m === "total") setTotal(quantite > 0 && prixUnitaire > 0 ? String(Math.round(quantite * prixUnitaire * 100) / 100) : "");
    setMode(m);
  };

  const totalEnregistre = Math.round(quantite * prixUnitaire * 100) / 100;
  const ecartArrondi = mode === "total" && quantite > 0 && Number.isFinite(totalSaisi) && Math.abs(totalEnregistre - totalSaisi) > 0.005;

  return (
    <div className="space-y-3">
      <div role="radiogroup" aria-label="Façon de saisir le prix" className="inline-flex rounded-lg bg-muted p-0.5 text-xs">
        {([
          ["unitaire", "Prix unitaire"],
          ["total", "Montant total"],
        ] as const).map(([m, libelle]) => (
          <button
            key={m}
            type="button"
            role="radio"
            aria-checked={mode === m}
            onClick={() => basculer(m)}
            className={`h-7 px-3 rounded-md transition-colors ${mode === m ? "bg-card text-foreground font-medium shadow-sm" : "text-muted-foreground hover:text-foreground"}`}
          >
            {libelle}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-2 gap-4">
        <FormField control={form.control} name="quantite" render={({ field }) => (
          <FormItem><FormLabel>{libelleQuantite}</FormLabel><FormControl><Input type="number" inputMode="decimal" {...field} /></FormControl><FormMessage /></FormItem>
        )} />
        {mode === "unitaire" ? (
          <FormField control={form.control} name="prixUnitaire" render={({ field }) => (
            <FormItem><FormLabel>Prix unitaire (FCFA)</FormLabel><FormControl><Input type="number" inputMode="decimal" {...field} /></FormControl><FormMessage /></FormItem>
          )} />
        ) : (
          <div className="space-y-2">
            <Label htmlFor="montant-total">Montant total (FCFA)</Label>
            <Input id="montant-total" type="number" inputMode="decimal" value={total} onChange={(e) => setTotal(e.target.value)} />
          </div>
        )}
      </div>

      <p className="text-sm text-muted-foreground tabular-nums">
        {mode === "unitaire" ? (
          <>Total : <span className="text-foreground font-medium">{formatFCFA(totalEnregistre)}</span></>
        ) : quantite > 0 ? (
          <>
            Prix unitaire calculé : <span className="text-foreground font-medium">{prixUnitaire.toLocaleString("fr-FR", { maximumFractionDigits: 2 })} FCFA</span>
            {ecartArrondi && <span className="block text-xs">Arrondi au centime : {totalEnregistre.toLocaleString("fr-FR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} FCFA enregistrés</span>}
          </>
        ) : (
          "Saisissez la quantité pour calculer le prix unitaire"
        )}
      </p>
    </div>
  );
}
