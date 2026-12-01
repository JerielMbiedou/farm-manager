import { useState, useEffect, Fragment, useMemo } from "react";
import { useParams } from "wouter";
import { 
  useGetBande,
  useListBandeDepenses,
  useCreateBandeDepense,
  useUpdateBandeDepense,
  useDeleteBandeDepense,
  useListBandeVentes,
  useCreateBandeVente,
  useUpdateBandeVente,
  useDeleteBandeVente,
  useGetBandeChargesFixe,
  useUpdateBandeChargesFixe,
  useListBandeDepensesVente,
  useCreateBandeDepenseVente,
  useUpdateBandeDepenseVente,
  useDeleteBandeDepenseVente,
  useGetBandeMortalite,
  useCreateBandeMortalite,
  useUpdateBandeMortalite,
  useDeleteBandeMortalite,
  useGetBandePesees,
  useCreateBandePesee,
  useDeleteBandePesee,
  useGetBandeConsommation,
  useCreateBandeConsommation,
  useDeleteBandeConsommation,
  useGetBandeVaccinations,
  useCreateBandeVaccination,
  useUpdateBandeVaccination,
  useUpdateBande,
  useGetMe,
  getGetBandeQueryKey,
  getListBandeDepensesQueryKey,
  getListBandeVentesQueryKey,
  getGetBandeChargesFixeQueryKey,
  getListBandeDepensesVenteQueryKey,
  getGetBandeMortaliteQueryKey,
  getGetBandePeseesQueryKey,
  getGetBandeConsommationQueryKey,
  getGetBandeVaccinationsQueryKey,
} from "@workspace/api-client-react";
import { useQueryClient, useQuery, useMutation } from "@tanstack/react-query";
import { formatFCFA } from "@/lib/format";
import { Graphique, resumeSerie } from "@/components/graphique";
import { getAgeJours } from "@/lib/utils";
import { format } from "date-fns";
import { fr } from "date-fns/locale";

import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow, TableFooter } from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { useToast } from "@/hooks/use-toast";
import { confirmAction } from "@/lib/confirm-dialog";
import { useSortable } from "@/lib/use-sortable";
import { usePaged } from "@/lib/use-paged";
import { DataPagination } from "@/components/data-pagination";
import { Plus, Pencil, Trash2, ArrowLeft, Receipt, ShoppingCart, Info, CheckSquare, Skull, Scale, Wheat, Syringe, Check, Download, Droplets, Pill, BookOpen, ChevronDown, ChevronRight, Search, CheckCircle2, Lock, RotateCcw, FileText, Menu, ClipboardList } from "lucide-react";
import { SERIES, VERT, LATERITE, NEUTRE } from "@/lib/palette";
import ScanVentes from "@/components/scan-ventes";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { ChampsQuantitePrix } from "@/components/champs-quantite-prix";
import { Link } from "wouter";
import { BandeDetail } from "@workspace/api-client-react";
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend, BarChart, Bar, PieChart, Pie, Cell, ComposedChart, Area } from "recharts";
import { CreateBandeDepenseBodyCategorie } from "@workspace/api-client-react";
import { exportBandePDF, exportBandeExcel, generateRapportBande, exportDepensesPDF } from "@/lib/export";
import { setPageTitle } from "@/lib/page-title";
import { useConsommationEau, useCreateConsommationEau, useDeleteConsommationEau, useTraitements, useCreateTraitement, useDeleteTraitement, useObservations, useCreateObservation, useDeleteObservation, useReferencePoids } from "@/lib/bande-extras-api";
import ScanFiche from "@/components/scan-fiche";
import DesignationCombobox, { type DesignationSuggestion } from "@/components/designation-combobox";
import JournalDuJour from "@/components/journal-du-jour";

// Désignations qui ressemblent à un actif amortissable (BLOC 3 — alerte UI)
const DESIGNATIONS_ACTIFS_POTENTIELS = [
  "mangeoire", "mangeoires", "abreuvoir", "abreuvoirs", "balance",
  "pompe", "groupe electrogene", "groupe électrogène", "generateur", "générateur",
  "réfrigérateur", "refrigerateur", "congélateur", "congelateur",
  "broyeur", "mélangeur", "melangeur", "ventilateur",
  "thermometre", "thermomètre", "hygrometre", "hygromètre",
  "lampe chauffante", "incubateur",
];

function normalizeStr(s: string): string {
  return (s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim();
}

// Phases d'élevage : valeurs par défaut, écrasées par /api/parametres au montage (BLOC 3).
import { getPhasesSync, preloadBrand, type PhaseConfig } from "@/lib/branding";
import { legendeLisible } from "@/lib/chart-legende";
import { SortableHead } from "@/components/sortable-head";
import { GroupToggle } from "@/components/group-toggle";
import { useOngletUrl } from "@/lib/onglet-url";

const DEFAULT_PHASES: PhaseConfig[] = [
  { nom: "Demarrage", label: "Démarrage", min: 1, max: 15, color: "#BFD9C5" },
  { nom: "Croissance", label: "Croissance", min: 16, max: 28, color: "#6FAE80" },
  { nom: "Finition", label: "Finition", min: 29, max: 45, color: "#1E7B34" },
  { nom: "Reforme", label: "Réformé", min: 46, max: 999, color: "#9E4A1A" },
];

function getPhaseFromArr(phases: PhaseConfig[], ageJours: number) {
  return phases.find(p => ageJours >= p.min && ageJours <= p.max) || phases[phases.length - 1];
}

const depenseSchema = z.object({
  date: z.string().min(1, "La date est requise"),
  designation: z.string().min(1, "La désignation est requise"),
  categorie: z.nativeEnum(CreateBandeDepenseBodyCategorie),
  quantite: z.coerce.number().min(0, "La quantité doit être positive"),
  prixUnitaire: z.coerce.number().min(0, "Le prix unitaire doit être positif"),
});

const venteSchema = z.object({
  date: z.string().min(1, "La date est requise"),
  quantiteVendue: z.coerce.number().min(1, "La quantité doit être supérieure à 0"),
  prixUnitaire: z.coerce.number().min(0, "Le prix unitaire doit être positif"),
});

const depenseVenteSchema = z.object({
  designation: z.string().min(1, "La désignation est requise"),
  montant: z.coerce.number().min(0, "Le montant doit être positif"),
});

const chargesFixesSchema = z.object({
  loyer: z.coerce.number().min(0, "Le loyer doit être positif"),
});

const mortaliteSchema = z.object({
  date: z.string().min(1, "La date est requise"),
  ageJours: z.coerce.number().min(1, "L'âge est requis"),
  decesJour: z.coerce.number().min(0, "Le nombre de décès est requis"),
});

const peseeSchema = z.object({
  date: z.string().min(1, "La date est requise"),
  ageJours: z.coerce.number().min(1, "L'âge est requis"),
  poidsMoyenG: z.coerce.number().min(0, "Le poids est requis"),
  poidsMinG: z.coerce.number().optional(),
  poidsMaxG: z.coerce.number().optional(),
  objectifPoidsG: z.coerce.number().optional(),
});

const consommationSchema = z.object({
  date: z.string().min(1, "La date est requise"),
  quantiteKg: z.coerce.number().min(0, "La quantité est requise"),
});

function SyncStockBanner() {
  const [enabled, setEnabled] = useState<boolean | null>(null);
  useEffect(() => {
    const baseUrl = import.meta.env.VITE_API_BASE_URL || `${window.location.origin}/api`;
    fetch(`${baseUrl}/parametres`, { credentials: "include" })
      .then(r => r.ok ? r.json() : [])
      .then((rows: Array<{ cle: string; valeur: string }>) => {
        const p = rows.find(x => x.cle === "sync_stock_consommation");
        setEnabled(p ? p.valeur === "true" : true);
      })
      .catch(() => setEnabled(null));
  }, []);
  if (enabled === null) return null;
  if (enabled) {
    return (
      <div className="border border-success/25 bg-success/10 text-success text-sm px-3 py-2 rounded-md" data-testid="sync-banner-on">
        Synchronisation du stock active : chaque consommation saisie est déduite du stock d'aliment
      </div>
    );
  }
  return (
    <div className="border border-warning/25 bg-warning/10 text-warning text-sm px-3 py-2 rounded-md flex items-center gap-2 flex-wrap" data-testid="sync-banner-off">
      <span>ℹ️ Synchronisation stock désactivée — pensez à mettre à jour votre stock manuellement.</span>
      <Link href="/parametres" className="underline font-medium">Activer dans Paramètres →</Link>
    </div>
  );
}

const vaccinSchema = z.object({
  jourPrevu: z.coerce.number().min(0, "Le jour est requis"),
  nom: z.string().min(1, "Le nom est requis"),
  description: z.string().optional(),
});

const eauSchema = z.object({
  date: z.string().min(1, "La date est requise"),
  ageJours: z.coerce.number().min(1, "L'âge est requis"),
  quantiteLitres: z.coerce.number().min(0, "La quantité est requise"),
});

const traitementSchema = z.object({
  date: z.string().min(1, "La date est requise"),
  ageJours: z.coerce.number().min(1, "L'âge est requis"),
  produit: z.string().min(1, "Le produit est requis"),
  type: z.string().default("traitement"),
  dosage: z.string().optional(),
  observations: z.string().optional(),
});

const observationSchema = z.object({
  date: z.string().min(1, "La date est requise"),
  ageJours: z.coerce.number().min(1, "L'âge est requis"),
  contenu: z.string().min(1, "Le contenu est requis"),
});

const PROD_CAT_LABELS: Record<string, string> = {
  poussins: "Poussins", aliments: "Aliments", concentre: "Concentré",
  prophylaxie: "Prophylaxie", medicaments: "Prophylaxie", veterinaire: "Prophylaxie",
  carburant: "Carburant", salaires: "Salaires", transport: "Transport",
  main_oeuvre: "Main-d'œuvre",
  energie: "Énergie", equipement: "Équipement", nettoyage: "Nettoyage",
  autre: "Autre",
};
const PROD_CAT_ORDER = ["poussins", "aliments", "concentre", "prophylaxie", "carburant", "salaires", "transport", "main_oeuvre", "energie", "equipement", "nettoyage", "autre"];
const PROD_CAT_COLORS: Record<string, string> = {
  poussins: "bg-muted text-foreground border-border",
  aliments: "bg-muted text-foreground border-border",
  concentre: "bg-muted text-foreground border-border",
  prophylaxie: "bg-muted text-foreground border-border",
  medicaments: "bg-muted text-foreground border-border",
  veterinaire: "bg-muted text-foreground border-border",
  carburant: "bg-muted text-foreground border-border",
  salaires: "bg-muted text-foreground border-border",
  transport: "bg-muted text-foreground border-border",
  main_oeuvre: "bg-muted text-foreground border-border",
  autre: "bg-muted text-foreground border-border",
};

export type ChargeFixeLigne = { id: string; designation: string; montant: number };

function formatDateCourte(d?: string | null): string {
  if (!d) return "—";
  const parsed = new Date(d);
  return isNaN(parsed.getTime()) ? "—" : format(parsed, "dd/MM/yyyy");
}

function DepensesGroupedTable({
  items,
  isReadOnly,
  onEdit,
  onDelete,
  onExportPDF,
  chargesFixes = [],
  onVoirCharges,
}: {
  items: Array<{ id: number; date?: string | null; designation: string; categorie: string; quantite: number; prixUnitaire: number; montant: number }>;
  isReadOnly: boolean;
  onEdit: (item: any) => void;
  onDelete: (id: number) => void;
  onExportPDF?: (items: any[], chargesFixes: ChargeFixeLigne[]) => void;
  chargesFixes?: ChargeFixeLigne[];
  onVoirCharges?: () => void;
}) {
  const [search, setSearch] = useState("");
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});

  const filtered = useMemo(() => {
    if (!search.trim()) return items;
    const q = search.toLowerCase();
    return items.filter(i =>
      i.designation.toLowerCase().includes(q) || formatDateCourte(i.date).includes(q)
    );
  }, [items, search]);

  const grouped = useMemo(() => {
    const g: Record<string, typeof items> = {};
    for (const item of filtered) {
      const cat = item.categorie || "autre";
      if (!g[cat]) g[cat] = [];
      g[cat].push(item);
    }
    // Chronologique dans chaque catégorie ; les lignes sans date passent à la fin.
    for (const cat of Object.keys(g)) {
      g[cat]!.sort((a, b) => {
        const ad = a.date ? new Date(a.date).getTime() : Infinity;
        const bd = b.date ? new Date(b.date).getTime() : Infinity;
        return ad - bd;
      });
    }
    return g;
  }, [filtered]);

  // Les charges fixes ne sont pas saisies ici (amortissements, imprévus, loyer,
  // charges personnalisées) : on les affiche en lecture seule pour que le pied
  // du tableau donne le coût réel de la bande.
  const chargesFixesFiltrees = useMemo(() => {
    if (!search.trim()) return chargesFixes;
    const q = search.toLowerCase();
    return chargesFixes.filter(c => c.designation.toLowerCase().includes(q));
  }, [chargesFixes, search]);
  const chargesFixesTotal = chargesFixesFiltrees.reduce((s, c) => s + (c.montant || 0), 0);

  const sortedCats = useMemo(() =>
    Object.keys(grouped).sort((a, b) => {
      const ai = PROD_CAT_ORDER.indexOf(a); const bi = PROD_CAT_ORDER.indexOf(b);
      return (ai === -1 ? 99 : ai) - (bi === -1 ? 99 : bi);
    }), [grouped]);

  const filteredTotal = filtered.reduce((s, i) => s + (i.montant || 0), 0);
  const colCount = isReadOnly ? 6 : 7;

  return (
    <div className="space-y-0">
      <div className="px-6 pt-4 pb-3 border-b flex items-center gap-3">
        <div className="relative flex-1 max-w-xs">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <input
            className="w-full pl-9 pr-3 py-1.5 text-sm border rounded-md bg-background focus:outline-none focus:ring-1 focus:ring-primary"
            placeholder="Rechercher une désignation ou une date…"
            aria-label="Rechercher une dépense par désignation ou par date"
            value={search}
            onChange={e => setSearch(e.target.value)}
          />
        </div>
        {search && (
          <button className="text-xs text-muted-foreground hover:text-foreground" onClick={() => setSearch("")}>Effacer</button>
        )}
        {onExportPDF && (
          <Button
            variant="outline"
            size="sm"
            className="gap-2 ml-auto"
            disabled={filtered.length === 0 && chargesFixesFiltrees.length === 0}
            onClick={() => onExportPDF(filtered, chargesFixesFiltrees)}
            title={search ? "Exporter en PDF les lignes affichées" : "Exporter le tableau en PDF"}
          >
            <Download className="h-4 w-4" /> PDF
          </Button>
        )}
      </div>
      <div className="overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow className="bg-muted/30">
              <TableHead className="w-10"></TableHead>
              <TableHead className="w-28">Date</TableHead>
              <TableHead>Désignation</TableHead>
              <TableHead className="text-right">Qté</TableHead>
              <TableHead className="text-right">Prix unit.</TableHead>
              <TableHead className="text-right">Total</TableHead>
              {!isReadOnly && <TableHead className="text-right w-24">Actions</TableHead>}
            </TableRow>
          </TableHeader>
          <TableBody>
            {filtered.length === 0 && chargesFixesFiltrees.length === 0 ? (
              <TableRow>
                <TableCell colSpan={colCount} className="text-center py-10 text-muted-foreground">
                  {search ? "Aucun résultat pour cette recherche" : "Aucune dépense enregistrée"}
                </TableCell>
              </TableRow>
            ) : (
              sortedCats.map(cat => {
                const catItems = grouped[cat]!;
                const subtotal = catItems.reduce((s, i) => s + (i.montant || 0), 0);
                const isCollapsed = collapsed[cat];
                const label = PROD_CAT_LABELS[cat] || cat.replace('_', ' ');
                const badgeColor = PROD_CAT_COLORS[cat] || PROD_CAT_COLORS.autre;
                return (
                  <Fragment key={cat}>
                    <TableRow
                      className="bg-muted/20 cursor-pointer hover:bg-muted/40 transition-colors"
                      onClick={() => setCollapsed(prev => ({ ...prev, [cat]: !prev[cat] }))}
                    >
                      <TableCell className="w-10 px-3">
                        <GroupToggle collapsed={!!isCollapsed} label={label} onToggle={() => setCollapsed(prev => ({ ...prev, [cat]: !prev[cat] }))} />
                      </TableCell>
                      <TableCell colSpan={3} className="font-semibold">
                        <div className="flex items-center gap-2">
                          <span className={`inline-flex items-center px-2 py-0.5 rounded border text-xs font-medium ${badgeColor}`}>{label}</span>
                          <span className="text-muted-foreground text-sm font-normal">
                            ({catItems.length} {catItems.length > 1 ? "lignes" : "ligne"})
                          </span>
                        </div>
                      </TableCell>
                      <TableCell className="text-right text-sm text-muted-foreground font-medium">Sous-total</TableCell>
                      <TableCell className="text-right font-semibold">{formatFCFA(subtotal)}</TableCell>
                      {!isReadOnly && <TableCell></TableCell>}
                    </TableRow>
                    {!isCollapsed && catItems.map(item => (
                      <TableRow key={item.id} className="hover:bg-muted/10">
                        <TableCell></TableCell>
                        <TableCell className="text-sm text-muted-foreground whitespace-nowrap">{formatDateCourte(item.date)}</TableCell>
                        <TableCell className="font-medium text-sm">{item.designation}</TableCell>
                        <TableCell className="text-right text-sm">{item.quantite}</TableCell>
                        <TableCell className="text-right text-sm">{formatFCFA(item.prixUnitaire)}</TableCell>
                        <TableCell className="text-right font-medium text-sm">{formatFCFA(item.montant)}</TableCell>
                        {!isReadOnly && (
                          <TableCell className="text-right">
                            <div className="flex justify-end gap-1">
                              <Button variant="ghost" size="icon" aria-label={`Modifier ${item.designation}`} className="h-8 w-8" onClick={e => { e.stopPropagation(); onEdit(item); }}>
                                <Pencil className="h-3.5 w-3.5" />
                              </Button>
                              <Button variant="ghost" size="icon" aria-label={`Supprimer ${item.designation}`} className="h-8 w-8 text-destructive" onClick={e => { e.stopPropagation(); onDelete(item.id); }}>
                                <Trash2 className="h-3.5 w-3.5" />
                              </Button>
                            </div>
                          </TableCell>
                        )}
                      </TableRow>
                    ))}
                  </Fragment>
                );
              })
            )}
            {chargesFixesFiltrees.length > 0 && (() => {
              const isCollapsed = collapsed["__charges_fixes"];
              return (
                <Fragment key="__charges_fixes">
                  <TableRow
                    className="bg-muted/20 cursor-pointer hover:bg-muted/40 transition-colors"
                    onClick={() => setCollapsed(prev => ({ ...prev, __charges_fixes: !prev.__charges_fixes }))}
                  >
                    <TableCell className="w-10 px-3">
                      <GroupToggle collapsed={!!isCollapsed} label="Charges fixes" onToggle={() => setCollapsed(prev => ({ ...prev, __charges_fixes: !prev.__charges_fixes }))} />
                    </TableCell>
                    <TableCell colSpan={3} className="font-semibold">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="inline-flex items-center px-2 py-0.5 rounded border text-xs font-medium bg-muted text-muted-foreground border-border">Charges fixes</span>
                        <span className="text-muted-foreground text-sm font-normal">
                          ({chargesFixesFiltrees.length} {chargesFixesFiltrees.length > 1 ? "lignes" : "ligne"})
                        </span>
                        {onVoirCharges && (
                          <button
                            className="inline-flex items-center min-h-11 -my-3.5 px-1 text-xs text-muted-foreground underline underline-offset-2 hover:text-foreground font-normal"
                            onClick={e => { e.stopPropagation(); onVoirCharges(); }}
                          >
                            gérer dans l'onglet Charges
                          </button>
                        )}
                      </div>
                    </TableCell>
                    <TableCell className="text-right text-sm text-muted-foreground font-medium">Sous-total</TableCell>
                    <TableCell className="text-right font-semibold">{formatFCFA(chargesFixesTotal)}</TableCell>
                    {!isReadOnly && <TableCell></TableCell>}
                  </TableRow>
                  {!isCollapsed && chargesFixesFiltrees.map(charge => (
                    <TableRow key={charge.id} className="hover:bg-muted/10">
                      <TableCell></TableCell>
                      <TableCell className="text-sm text-muted-foreground">—</TableCell>
                      <TableCell className="font-medium text-sm">{charge.designation}</TableCell>
                      <TableCell></TableCell>
                      <TableCell></TableCell>
                      <TableCell className="text-right font-medium text-sm">{formatFCFA(charge.montant)}</TableCell>
                      {!isReadOnly && <TableCell></TableCell>}
                    </TableRow>
                  ))}
                </Fragment>
              );
            })()}
          </TableBody>
          {(filtered.length > 0 || chargesFixesFiltrees.length > 0) && (
            <TableFooter>
              <TableRow className="bg-transparent hover:bg-transparent">
                <TableCell colSpan={5} className="font-medium">Total Dépenses</TableCell>
                <TableCell className="text-right font-medium">{formatFCFA(filteredTotal)}</TableCell>
                {!isReadOnly && <TableCell></TableCell>}
              </TableRow>
              {chargesFixesFiltrees.length > 0 && (
                <TableRow className="bg-transparent hover:bg-transparent">
                  <TableCell colSpan={5} className="font-medium text-muted-foreground">+ Charges fixes</TableCell>
                  <TableCell className="text-right font-medium text-muted-foreground">{formatFCFA(chargesFixesTotal)}</TableCell>
                  {!isReadOnly && <TableCell></TableCell>}
                </TableRow>
              )}
              <TableRow className="bg-primary/5">
                <TableCell colSpan={5} className="font-semibold">
                  {chargesFixesFiltrees.length > 0 ? "Coût total" : "Total des dépenses"}
                </TableCell>
                <TableCell className="text-right font-semibold text-primary">{formatFCFA(filteredTotal + chargesFixesTotal)}</TableCell>
                {!isReadOnly && <TableCell></TableCell>}
              </TableRow>
            </TableFooter>
          )}
        </Table>
      </div>
    </div>
  );
}

function VentesGroupedTable({
  items,
  isReadOnly,
  onEdit,
  onDelete,
}: {
  items: Array<{ id: number; date: string; quantiteVendue: number; prixUnitaire: number; montant: number }>;
  isReadOnly: boolean;
  onEdit: (item: any) => void;
  onDelete: (id: number) => void;
}) {
  const [search, setSearch] = useState("");
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});

  const sorted = useMemo(() =>
    [...items].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()),
    [items]
  );

  const filtered = useMemo(() => {
    if (!search.trim()) return sorted;
    const q = search.toLowerCase();
    return sorted.filter(i =>
      format(new Date(i.date), "dd/MM/yyyy").includes(q) ||
      format(new Date(i.date), "EEEE d MMMM yyyy", { locale: fr }).toLowerCase().includes(q)
    );
  }, [sorted, search]);

  const grouped = useMemo(() => {
    const g: Record<string, typeof items> = {};
    for (const item of filtered) {
      const key = item.date.slice(0, 10);
      if (!g[key]) g[key] = [];
      g[key].push(item);
    }
    return g;
  }, [filtered]);

  const sortedDates = useMemo(() =>
    Object.keys(grouped).sort((a, b) => b.localeCompare(a)),
    [grouped]
  );

  const filteredTotal = filtered.reduce((s, i) => s + (i.montant || 0), 0);
  const colCount = isReadOnly ? 4 : 5;

  return (
    <div className="space-y-0">
      <div className="px-6 pt-4 pb-3 border-b flex items-center gap-3">
        <div className="relative flex-1 max-w-xs">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <input
            className="w-full pl-9 pr-3 py-1.5 text-sm border rounded-md bg-background focus:outline-none focus:ring-1 focus:ring-primary"
            placeholder="Rechercher par date…"
            value={search}
            onChange={e => setSearch(e.target.value)}
          />
        </div>
        {search && (
          <button className="text-xs text-muted-foreground hover:text-foreground" onClick={() => setSearch("")}>Effacer</button>
        )}
      </div>
      <div className="overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow className="bg-muted/30">
              <TableHead className="w-10"></TableHead>
              <TableHead className="text-right">Quantité</TableHead>
              <TableHead className="text-right">Prix unitaire</TableHead>
              <TableHead className="text-right">Montant</TableHead>
              {!isReadOnly && <TableHead className="text-right w-24">Actions</TableHead>}
            </TableRow>
          </TableHeader>
          <TableBody>
            {filtered.length === 0 ? (
              <TableRow>
                <TableCell colSpan={colCount} className="text-center py-10 text-muted-foreground">
                  {search ? "Aucun résultat pour cette recherche" : "Aucune vente enregistrée"}
                </TableCell>
              </TableRow>
            ) : (
              sortedDates.map(dateKey => {
                const dayItems = grouped[dateKey]!;
                const subtotal = dayItems.reduce((s, i) => s + (i.montant || 0), 0);
                const totalQty = dayItems.reduce((s, i) => s + (i.quantiteVendue || 0), 0);
                const isCollapsed = collapsed[dateKey];
                const dateLabel = format(new Date(dateKey), "EEEE d MMMM yyyy", { locale: fr });
                const dateCourt = format(new Date(dateKey), "dd/MM/yyyy");
                return (
                  <Fragment key={dateKey}>
                    <TableRow
                      className="bg-muted/20 cursor-pointer hover:bg-muted/40 transition-colors"
                      onClick={() => setCollapsed(prev => ({ ...prev, [dateKey]: !prev[dateKey] }))}
                    >
                      <TableCell className="w-10 px-3">
                        <GroupToggle collapsed={!!isCollapsed} label={`Ventes du ${dateLabel}`} onToggle={() => setCollapsed(prev => ({ ...prev, [dateKey]: !prev[dateKey] }))} />
                      </TableCell>
                      <TableCell colSpan={2} className="font-semibold">
                        <div className="flex items-center gap-2">
                          <span className="inline-flex items-center px-2 py-0.5 rounded border text-xs font-medium bg-success/10 text-success border-success/25 capitalize">{dateLabel}</span>
                          <span className="text-muted-foreground text-sm font-normal">
                            ({dayItems.length} {dayItems.length > 1 ? "transactions" : "transaction"} — {totalQty} sujets)
                          </span>
                        </div>
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex flex-col items-end">
                          <span className="text-xs text-muted-foreground font-medium">Sous-total</span>
                          <span className="font-semibold">{formatFCFA(subtotal)}</span>
                        </div>
                      </TableCell>
                      {!isReadOnly && <TableCell></TableCell>}
                    </TableRow>
                    {!isCollapsed && dayItems.map(item => (
                      <TableRow key={item.id} className="hover:bg-muted/10">
                        <TableCell></TableCell>
                        <TableCell className="text-right text-sm">{item.quantiteVendue} sujets</TableCell>
                        <TableCell className="text-right text-sm">{formatFCFA(item.prixUnitaire)} / sujet</TableCell>
                        <TableCell className="text-right font-medium text-sm">{formatFCFA(item.montant)}</TableCell>
                        {!isReadOnly && (
                          <TableCell className="text-right">
                            <div className="flex justify-end gap-1">
                              <Button variant="ghost" size="icon" aria-label={`Modifier la vente du ${formatDateCourte(item.date)}`} className="h-8 w-8" onClick={e => { e.stopPropagation(); onEdit(item); }}>
                                <Pencil className="h-3.5 w-3.5" />
                              </Button>
                              <Button variant="ghost" size="icon" aria-label={`Supprimer la vente du ${formatDateCourte(item.date)}`} className="h-8 w-8 text-destructive" onClick={e => { e.stopPropagation(); onDelete(item.id); }}>
                                <Trash2 className="h-3.5 w-3.5" />
                              </Button>
                            </div>
                          </TableCell>
                        )}
                      </TableRow>
                    ))}
                  </Fragment>
                );
              })
            )}
          </TableBody>
          {filtered.length > 0 && (
            <TableFooter>
              <TableRow className="bg-primary/5">
                <TableCell colSpan={3} className="font-semibold">Total Recettes</TableCell>
                <TableCell className="text-right font-semibold text-primary">{formatFCFA(filteredTotal)}</TableCell>
                {!isReadOnly && <TableCell></TableCell>}
              </TableRow>
            </TableFooter>
          )}
        </Table>
      </div>
    </div>
  );
}

type BandeActifAllocation = {
  id: number;
  actifId: number;
  bandeId: number;
  fractionUtilisee: number;
  montantFixe: number | null;
  amortissement: number;
  actif: { id: number; nom: string; type: string; valeur: number; tauxAmortissementAnnuel: number; dateAcquisition: string };
};

function BandeChargesFixesPanel({ bandeId, isReadOnly, chargesFixes, detail }: {
  bandeId: number;
  isReadOnly: boolean;
  chargesFixes: any;
  detail: any;
}) {
  const qc = useQueryClient();
  const { toast } = useToast();
  const [addingActif, setAddingActif] = useState(false);
  const [creatingActif, setCreatingActif] = useState(false);
  const [selectedActifId, setSelectedActifId] = useState<string>("");
  const [fraction, setFraction] = useState<string>("100");
  // « pourcentage » : le montant est calculé (valeur × taux × fraction).
  // « montant » : l'utilisateur saisit directement ce que la bande supporte.
  const [modeImputation, setModeImputation] = useState<"pourcentage" | "montant">("pourcentage");
  const [montantFixe, setMontantFixe] = useState<string>("");
  const [nouvelActif, setNouvelActif] = useState({
    nom: "", type: "materiel", valeur: "", taux: "10",
    dateAcquisition: new Date().toISOString().split("T")[0],
  });

  const { data: allocations = [] } = useQuery<BandeActifAllocation[]>({
    queryKey: ["/api/bandes", bandeId, "actifs"],
    queryFn: async () => {
      const base = import.meta.env.BASE_URL || "/";
      const res = await fetch(`${base}api/bandes/${bandeId}/actifs`, { credentials: "include" });
      return res.ok ? res.json() : [];
    },
  });

  const { data: actifsDisponibles = [] } = useQuery<any[]>({
    queryKey: ["/api/actifs"],
    queryFn: async () => {
      const base = import.meta.env.BASE_URL || "/";
      const res = await fetch(`${base}api/actifs`, { credentials: "include" });
      return res.ok ? res.json() : [];
    },
  });

  const reinitialiserFormulairesActif = () => {
    setAddingActif(false);
    setCreatingActif(false);
    setSelectedActifId("");
    setFraction("100");
    setModeImputation("pourcentage");
    setMontantFixe("");
    setNouvelActif({ nom: "", type: "materiel", valeur: "", taux: "10", dateAcquisition: new Date().toISOString().split("T")[0] });
  };

  // Les montants d'amortissement entrent dans les charges fixes de la bande :
  // le détail de la bande doit être rafraîchi en même temps que la liste.
  const invaliderActifs = () => {
    qc.invalidateQueries({ queryKey: ["/api/bandes", bandeId, "actifs"] });
    qc.invalidateQueries({ queryKey: ["/api/actifs"] });
    qc.invalidateQueries({ queryKey: getGetBandeQueryKey(bandeId) });
  };

  const corpsAllocation = () => ({
    fractionUtilisee: modeImputation === "pourcentage" ? parseFloat(fraction) / 100 : 1,
    montantFixe: modeImputation === "montant" ? parseFloat(montantFixe) : null,
  });

  const messageErreur = async (res: Response) => {
    const data = await res.json().catch(() => ({} as any));
    return (data && (data.message || data.error)) || "Erreur";
  };

  const addAllocation = useMutation({
    mutationFn: async ({ actifId }: { actifId: number }) => {
      const base = import.meta.env.BASE_URL || "/";
      const res = await fetch(`${base}api/bandes/${bandeId}/actifs`, {
        method: "POST", credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ actifId, ...corpsAllocation() }),
      });
      if (!res.ok) throw new Error(await messageErreur(res));
      return res.json();
    },
    onSuccess: () => { invaliderActifs(); toast({ title: "Actif ajouté" }); reinitialiserFormulairesActif(); },
    onError: (e: any) => toast({ title: e?.message || "Erreur", variant: "destructive" }),
  });

  // Création d'un actif depuis l'écran de la bande, puis association immédiate :
  // évite le détour par le module Infrastructure.
  const createActif = useMutation({
    mutationFn: async () => {
      const base = import.meta.env.BASE_URL || "/";
      const res = await fetch(`${base}api/actifs`, {
        method: "POST", credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          nom: nouvelActif.nom.trim(),
          type: nouvelActif.type,
          valeur: parseFloat(nouvelActif.valeur),
          tauxAmortissementAnnuel: parseFloat(nouvelActif.taux) || 0,
          dateAcquisition: nouvelActif.dateAcquisition,
        }),
      });
      if (!res.ok) throw new Error(await messageErreur(res));
      const actif = await res.json();
      const resAssoc = await fetch(`${base}api/bandes/${bandeId}/actifs`, {
        method: "POST", credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ actifId: actif.id, ...corpsAllocation() }),
      });
      if (!resAssoc.ok) throw new Error(await messageErreur(resAssoc));
      return actif;
    },
    onSuccess: () => { invaliderActifs(); toast({ title: "Actif créé et associé à la bande" }); reinitialiserFormulairesActif(); },
    onError: (e: any) => toast({ title: e?.message || "Erreur", variant: "destructive" }),
  });

  const removeAllocation = useMutation({
    mutationFn: async (allocationId: number) => {
      const base = import.meta.env.BASE_URL || "/";
      const res = await fetch(`${base}api/bandes/${bandeId}/actifs/${allocationId}`, { method: "DELETE", credentials: "include" });
      if (!res.ok) throw new Error("Erreur");
      return res.json();
    },
    onSuccess: () => { invaliderActifs(); toast({ title: "Actif retiré" }); },
  });

  const updateAllocation = useMutation({
    mutationFn: async ({ id, fractionUtilisee }: { id: number; fractionUtilisee: number }) => {
      const base = import.meta.env.BASE_URL || "/";
      const res = await fetch(`${base}api/bandes/${bandeId}/actifs/${id}`, {
        method: "PUT", credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ fractionUtilisee }),
      });
      if (!res.ok) throw new Error("Erreur");
      return res.json();
    },
    onSuccess: () => { invaliderActifs(); toast({ title: "Fraction mise à jour" }); },
  });

  const totalAmortissementActifs = allocations.reduce((s: number, a: BandeActifAllocation) => s + a.amortissement, 0);
  const loyerLegacy = chargesFixes?.loyer || 0;
  const imprevus = chargesFixes?.imprévus || 0;
  // Taux réglé dans Paramètres (taux_imprevus), renvoyé par l'API.
  const tauxImprevus: number | null = (chargesFixes as any)?.tauxImprevus ?? null;
  const totalChargesCustom = (detail as any)?.totalChargesCustom || 0;
  const chargesFixesTotalServer = (detail as any)?.chargesFixesTotal || 0;

  const actifsDejaAlloues = new Set(allocations.map((a: BandeActifAllocation) => a.actifId));
  const actifsDispo = actifsDisponibles.filter((a: any) => !actifsDejaAlloues.has(a.id));

  const typeLabel: Record<string, string> = { terrain: "Terrain", batiment: "Bâtiment", materiel: "Matériel" };

  const montantFixeValide = parseFloat(montantFixe) > 0;
  const imputationValide = modeImputation === "pourcentage" ? parseFloat(fraction) > 0 : montantFixeValide;
  // Aperçu du montant en mode pourcentage, pour que la saisie reste lisible.
  const apercuMontant = (valeur?: number, taux?: number) => {
    if (modeImputation !== "pourcentage" || !valeur || !taux) return null;
    const pct = parseFloat(fraction);
    if (!Number.isFinite(pct)) return null;
    return Math.round(valeur * (taux / 100) * (pct / 100));
  };
  const actifSelectionne = actifsDisponibles.find((a: any) => String(a.id) === selectedActifId);

  // Bloc commun aux deux formulaires : pourcentage d'utilisation ou montant fixe.
  const champsImputation = (valeur?: number, taux?: number) => {
    const apercu = apercuMontant(valeur, taux);
    return (
      <div className="space-y-2">
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor="actif-imputation" className="text-xs text-muted-foreground mb-1 block">Imputation à cette bande</label>
            <select id="actif-imputation"
              className="w-full border rounded-md px-3 py-2 text-sm bg-background"
              value={modeImputation}
              onChange={e => setModeImputation(e.target.value as "pourcentage" | "montant")}
            >
              <option value="pourcentage">Pourcentage d'utilisation</option>
              <option value="montant">Montant fixe</option>
            </select>
          </div>
          <div>
            {modeImputation === "pourcentage" ? (
              <>
                <label htmlFor="actif-fraction" className="text-xs text-muted-foreground mb-1 block">Fraction utilisée (%)</label>
                <Input id="actif-fraction" type="number" min={1} max={100} step={1} value={fraction} onChange={e => setFraction(e.target.value)} />
              </>
            ) : (
              <>
                <label htmlFor="actif-montant-fixe" className="text-xs text-muted-foreground mb-1 block">Montant pour cette bande (FCFA)</label>
                <Input id="actif-montant-fixe" type="number" min={0} step={100} value={montantFixe} onChange={e => setMontantFixe(e.target.value)} placeholder="ex. 150000" />
              </>
            )}
          </div>
        </div>
        <p className="text-xs text-muted-foreground">
          {modeImputation === "pourcentage"
            ? (apercu !== null
                ? `Montant imputé : ${formatFCFA(apercu)} (valeur × taux × fraction).`
                : "Le montant est calculé : valeur de l'actif × taux d'amortissement × fraction utilisée.")
            : "Ce montant est imputé tel quel à la bande, sans calcul."}
        </p>
      </div>
    );
  };

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <CardTitle className="text-lg">Actifs utilisés pour cette bande</CardTitle>
            {!isReadOnly && !addingActif && !creatingActif && (
              <div className="flex gap-2">
                {actifsDispo.length > 0 && (
                  <Button size="sm" variant="outline" onClick={() => { reinitialiserFormulairesActif(); setAddingActif(true); }}>
                    <Plus className="h-4 w-4 mr-1" />Associer un actif
                  </Button>
                )}
                <Button size="sm" variant="outline" onClick={() => { reinitialiserFormulairesActif(); setCreatingActif(true); }}>
                  <Plus className="h-4 w-4 mr-1" />Nouvel actif
                </Button>
              </div>
            )}
          </div>
          <p className="text-sm text-muted-foreground">Les actifs (bâtiments, matériel) utilisés par cette bande. Pour chacun, indiquez soit la fraction utilisée — l'amortissement est alors calculé —, soit directement le montant que la bande supporte.</p>
        </CardHeader>
        <CardContent className="space-y-4">
          {addingActif && (
            <div className="p-4 border rounded-lg bg-muted/20 space-y-3">
              <div className="font-medium text-sm">Associer un actif existant</div>
              <div>
                <label htmlFor="actif-existant" className="text-xs text-muted-foreground mb-1 block">Actif</label>
                <select id="actif-existant"
                  className="w-full border rounded-md px-3 py-2 text-sm bg-background"
                  value={selectedActifId}
                  onChange={e => setSelectedActifId(e.target.value)}
                >
                  <option value="">Choisir un actif…</option>
                  {actifsDispo.map((a: any) => (
                    <option key={a.id} value={String(a.id)}>{a.nom} ({typeLabel[a.type] || a.type}) — {formatFCFA(a.valeur)}</option>
                  ))}
                </select>
              </div>
              {champsImputation(actifSelectionne?.valeur, actifSelectionne?.tauxAmortissementAnnuel)}
              <div className="flex gap-2">
                <Button size="sm" disabled={!selectedActifId || !imputationValide || addAllocation.isPending} onClick={() => addAllocation.mutate({ actifId: parseInt(selectedActifId) })}>Confirmer</Button>
                <Button size="sm" variant="outline" onClick={reinitialiserFormulairesActif}>Annuler</Button>
              </div>
            </div>
          )}
          {creatingActif && (
            <div className="p-4 border rounded-lg bg-muted/20 space-y-3">
              <div className="font-medium text-sm">Nouvel actif</div>
              <div className="grid grid-cols-2 gap-3">
                <div className="col-span-2">
                  <label htmlFor="nouvel-actif-nom" className="text-xs text-muted-foreground mb-1 block">Nom</label>
                  <Input id="nouvel-actif-nom" value={nouvelActif.nom} onChange={e => setNouvelActif(v => ({ ...v, nom: e.target.value }))} placeholder="ex. Poulailler principal" />
                </div>
                <div>
                  <label htmlFor="nouvel-actif-type" className="text-xs text-muted-foreground mb-1 block">Type</label>
                  <select id="nouvel-actif-type"
                    className="w-full border rounded-md px-3 py-2 text-sm bg-background"
                    value={nouvelActif.type}
                    onChange={e => setNouvelActif(v => ({ ...v, type: e.target.value }))}
                  >
                    <option value="materiel">Matériel</option>
                    <option value="batiment">Bâtiment</option>
                    <option value="terrain">Terrain</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="nouvel-actif-valeur" className="text-xs text-muted-foreground mb-1 block">Valeur (FCFA)</label>
                  <Input id="nouvel-actif-valeur" type="number" min={0} step={1000} value={nouvelActif.valeur} onChange={e => setNouvelActif(v => ({ ...v, valeur: e.target.value }))} placeholder="ex. 3000000" />
                </div>
                <div>
                  <label htmlFor="nouvel-actif-taux" className="text-xs text-muted-foreground mb-1 block">Amortissement par bande (%)</label>
                  <Input id="nouvel-actif-taux" type="number" min={0} max={100} step={1} value={nouvelActif.taux} onChange={e => setNouvelActif(v => ({ ...v, taux: e.target.value }))} />
                </div>
                <div>
                  <label htmlFor="nouvel-actif-date" className="text-xs text-muted-foreground mb-1 block">Date d'acquisition</label>
                  <Input id="nouvel-actif-date" type="date" value={nouvelActif.dateAcquisition} onChange={e => setNouvelActif(v => ({ ...v, dateAcquisition: e.target.value }))} />
                </div>
              </div>
              {champsImputation(parseFloat(nouvelActif.valeur) || undefined, parseFloat(nouvelActif.taux) || undefined)}
              <p className="text-xs text-muted-foreground">
                L'actif est aussi ajouté au module Infrastructure : vous pourrez l'associer aux bandes suivantes sans le ressaisir.
              </p>
              <div className="flex gap-2">
                <Button
                  size="sm"
                  disabled={!nouvelActif.nom.trim() || !(parseFloat(nouvelActif.valeur) > 0) || !imputationValide || createActif.isPending}
                  onClick={() => createActif.mutate()}
                >
                  Créer et associer
                </Button>
                <Button size="sm" variant="outline" onClick={reinitialiserFormulairesActif}>Annuler</Button>
              </div>
            </div>
          )}
          {allocations.length === 0 && !addingActif && !creatingActif ? (
            <div className="text-center py-8 text-muted-foreground text-sm">
              <p>Aucun actif associé à cette bande</p>
              {!isReadOnly && (
                <p className="text-xs mt-1">
                  {actifsDisponibles.length === 0
                    ? "Utilisez « Nouvel actif » pour en créer un directement ici."
                    : "Associez un actif existant, ou créez-en un nouveau."}
                </p>
              )}
            </div>
          ) : (
            <div className="space-y-2">
              {allocations.map((a: BandeActifAllocation) => (
                <div key={a.id} className="flex items-center gap-3 p-3 border rounded-lg bg-card">
                  <div className="flex-1">
                    <div className="font-medium text-sm">{a.actif.nom}</div>
                    <div className="text-xs text-muted-foreground">
                      {typeLabel[a.actif.type] || a.actif.type} · {formatFCFA(a.actif.valeur)} · Taux : {a.actif.tauxAmortissementAnnuel}%/an
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-sm font-semibold">{formatFCFA(a.amortissement)}</div>
                    <div className="text-xs text-muted-foreground">
                      {a.montantFixe != null ? "montant fixe" : `${Math.round(a.fractionUtilisee * 100)}% utilisé`}
                    </div>
                  </div>
                  {!isReadOnly && (
                    <Button variant="ghost" size="icon" aria-label={`Retirer ${a.actif.nom} de la bande`} className="h-7 w-7 text-destructive shrink-0" onClick={() => removeAllocation.mutate(a.id)}>
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  )}
                </div>
              ))}
            </div>
          )}
          {allocations.length > 0 && (
            <div className="flex justify-between items-center pt-2 border-t font-semibold">
              <span>Total amortissement actifs</span>
              <span>{formatFCFA(totalAmortissementActifs)}</span>
            </div>
          )}
        </CardContent>
      </Card>

      <ChargesFixesCustomCard bandeId={bandeId} isReadOnly={isReadOnly} />

      <Card className="bg-muted/30">
        <CardHeader><CardTitle className="text-lg">Récapitulatif charges fixes</CardTitle></CardHeader>
        <CardContent className="space-y-3">
          {loyerLegacy > 0 && (
            <div className="flex justify-between items-center py-2 border-b">
              <span className="text-muted-foreground">Loyer (hérité)</span>
              <span className="font-medium">{formatFCFA(loyerLegacy)}</span>
            </div>
          )}
          <div className="flex justify-between items-center py-2 border-b">
            <span className="text-muted-foreground">Amortissement actifs / matériel</span>
            <span className="font-medium">{formatFCFA(totalAmortissementActifs)}</span>
          </div>
          <div className="flex justify-between items-center py-2 border-b">
            <span className="text-muted-foreground">Imprévus{tauxImprevus != null ? ` (${tauxImprevus.toLocaleString("fr-FR")} % des dépenses)` : ""}</span>
            <span className="font-medium">{formatFCFA(imprevus)}</span>
          </div>
          <div className="flex justify-between items-center py-2 border-b">
            <span className="text-muted-foreground">Charges supplémentaires</span>
            <span className="font-medium">{formatFCFA(totalChargesCustom)}</span>
          </div>
          <div className="flex justify-between items-center pt-2 font-semibold text-base">
            <span>Total des charges fixes</span>
            <span className="text-destructive">{formatFCFA(chargesFixesTotalServer)}</span>
          </div>
          <p className="text-xs text-muted-foreground italic pt-1">
            Ces charges fixes sont incluses dans le coût de production total et le coût par sujet.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}

const CHARGE_FIXE_CATEGORIES = [
  { value: "loyer", label: "Loyer" },
  { value: "energie", label: "Énergie (électricité, gaz, bois)" },
  { value: "eau", label: "Eau" },
  { value: "assurance", label: "Assurance" },
  { value: "veterinaire", label: "Vétérinaire (forfait)" },
  { value: "administratif", label: "Administratif & taxes" },
  { value: "transport", label: "Transport & logistique" },
  { value: "nettoyage", label: "Nettoyage & vide sanitaire" },
  { value: "gardiennage", label: "Gardiennage & sécurité" },
  { value: "autre", label: "Autre" },
] as const;

const CHARGE_FIXE_DESIGNATION_SUGGESTIONS = [
  "Loyer mensuel", "Électricité", "Abonnement eau", "Assurance cheptel",
  "Cotisation vétérinaire", "Frais administratifs", "Transport poussins",
  "Vide sanitaire", "Désinfection bâtiment", "Gardiennage",
  "Chauffage", "Taxe municipale",
];

type ChargeCustom = {
  id: number;
  bandeId: number;
  designation: string;
  montant: number;
  categorie: string | null;
  commentaire: string | null;
};

function ChargesFixesCustomCard({ bandeId, isReadOnly }: { bandeId: number; isReadOnly: boolean }) {
  const qc = useQueryClient();
  const { toast } = useToast();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<ChargeCustom | null>(null);
  const [designation, setDesignation] = useState("");
  const [montant, setMontant] = useState("");
  const [categorie, setCategorie] = useState("autre");
  const [commentaire, setCommentaire] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const base = import.meta.env.BASE_URL || "/";

  const { data, isLoading } = useQuery<{ charges: ChargeCustom[]; total: number }>({
    queryKey: ["/api/bandes", bandeId, "charges-fixes-custom"],
    queryFn: async () => {
      const res = await fetch(`${base}api/bandes/${bandeId}/charges-fixes-custom`, { credentials: "include" });
      if (!res.ok) return { charges: [], total: 0 };
      return res.json();
    },
  });

  const charges = data?.charges ?? [];
  const total = data?.total ?? 0;

  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ["/api/bandes", bandeId, "charges-fixes-custom"] });
    qc.invalidateQueries({ queryKey: getGetBandeQueryKey(bandeId) });
  };

  const resetForm = () => {
    setEditing(null);
    setDesignation("");
    setMontant("");
    setCategorie("autre");
    setCommentaire("");
  };

  const openCreate = () => {
    resetForm();
    setDialogOpen(true);
  };

  const openEdit = (c: ChargeCustom) => {
    setEditing(c);
    setDesignation(c.designation);
    setMontant(String(c.montant));
    setCategorie(c.categorie || "autre");
    setCommentaire(c.commentaire || "");
    setDialogOpen(true);
  };

  async function submit() {
    if (!designation.trim()) { toast({ title: "Désignation requise", variant: "destructive" }); return; }
    const m = parseFloat(montant);
    if (!Number.isFinite(m) || m <= 0) { toast({ title: "Montant invalide", variant: "destructive" }); return; }
    setSubmitting(true);
    try {
      const url = editing
        ? `${base}api/bandes/${bandeId}/charges-fixes-custom/${editing.id}`
        : `${base}api/bandes/${bandeId}/charges-fixes-custom`;
      const res = await fetch(url, {
        method: editing ? "PUT" : "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ designation: designation.trim(), montant: m, categorie, commentaire: commentaire.trim() || undefined }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.message || "Erreur");
      }
      toast({ title: editing ? "Charge modifiée" : "Charge ajoutée" });
      invalidate();
      setDialogOpen(false);
      resetForm();
    } catch (e: any) {
      toast({ title: "Erreur", description: e.message, variant: "destructive" });
    } finally {
      setSubmitting(false);
    }
  }

  async function remove(c: ChargeCustom) {
    const ok = await confirmAction({
      title: "Supprimer cette charge ?",
      description: `« ${c.designation} » (${formatFCFA(c.montant)}) — cette action est irréversible.`,
      confirmText: "Supprimer",
      destructive: true,
    });
    if (!ok) return;
    try {
      const res = await fetch(`${base}api/bandes/${bandeId}/charges-fixes-custom/${c.id}`, { method: "DELETE", credentials: "include" });
      if (!res.ok) throw new Error((await res.json()).message || "Erreur");
      toast({ title: "Charge supprimée" });
      invalidate();
    } catch (e: any) {
      toast({ title: "Erreur", description: e.message, variant: "destructive" });
    }
  }

  const categorieLabel = (v: string | null) =>
    CHARGE_FIXE_CATEGORIES.find(c => c.value === (v || "autre"))?.label || (v || "Autre");

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle className="text-lg">Charges fixes supplémentaires</CardTitle>
          {!isReadOnly && (
            <Button size="sm" variant="outline" onClick={openCreate}>
              <Plus className="h-4 w-4 mr-1" />Ajouter
            </Button>
          )}
        </div>
        <p className="text-sm text-muted-foreground">
          Coûts fixes de cette bande non liés à un actif amortissable (énergie, eau, assurance, gardiennage, vide sanitaire, etc.)
        </p>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <div className="text-sm text-muted-foreground py-4">Chargement…</div>
        ) : charges.length === 0 ? (
          <div className="text-center py-6 text-sm text-muted-foreground">
            Aucune charge supplémentaire pour cette bande
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Désignation</TableHead>
                <TableHead>Catégorie</TableHead>
                <TableHead className="text-right">Montant</TableHead>
                {!isReadOnly && <TableHead className="w-[100px]">Actions</TableHead>}
              </TableRow>
            </TableHeader>
            <TableBody>
              {charges.map(c => (
                <TableRow key={c.id}>
                  <TableCell>
                    <div className="font-medium">{c.designation}</div>
                    {c.commentaire && <div className="text-xs text-muted-foreground">{c.commentaire}</div>}
                  </TableCell>
                  <TableCell className="text-sm text-muted-foreground">{categorieLabel(c.categorie)}</TableCell>
                  <TableCell className="text-right font-medium">{formatFCFA(c.montant)}</TableCell>
                  {!isReadOnly && (
                    <TableCell>
                      <div className="flex gap-1">
                        <Button variant="ghost" size="icon" aria-label={`Modifier ${c.designation}`} className="h-7 w-7" onClick={() => openEdit(c)}>
                          <Pencil className="h-3.5 w-3.5" />
                        </Button>
                        <Button variant="ghost" size="icon" aria-label={`Supprimer ${c.designation}`} className="h-7 w-7 text-destructive" onClick={() => remove(c)}>
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </TableCell>
                  )}
                </TableRow>
              ))}
            </TableBody>
            <TableFooter>
              <TableRow>
                <TableCell colSpan={2} className="font-semibold">Total</TableCell>
                <TableCell className="text-right font-semibold">{formatFCFA(total)}</TableCell>
                {!isReadOnly && <TableCell />}
              </TableRow>
            </TableFooter>
          </Table>
        )}

        <Dialog open={dialogOpen} onOpenChange={(o) => { setDialogOpen(o); if (!o) resetForm(); }}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>{editing ? "Modifier la charge fixe" : "Ajouter une charge fixe"}</DialogTitle>
            </DialogHeader>
            <div className="space-y-4">
              <div>
                <label htmlFor="charge-designation" className="text-sm font-medium mb-1 block">
                  Désignation<span className="text-destructive ml-1">*</span>
                </label>
                <DesignationCombobox id="charge-designation"
                  value={designation}
                  onChange={setDesignation}
                  suggestions={CHARGE_FIXE_DESIGNATION_SUGGESTIONS}
                  placeholder="Ex: Électricité, Gardiennage…"
                />
              </div>
              <div>
                <label htmlFor="charge-montant" className="text-sm font-medium mb-1 block">
                  Montant (FCFA)<span className="text-destructive ml-1">*</span>
                </label>
                <Input id="charge-montant" type="number" min={1} placeholder="Ex: 45000" value={montant} onChange={e => setMontant(e.target.value)} />
              </div>
              <div>
                <label htmlFor="charge-categorie" className="text-sm font-medium mb-1 block">Catégorie</label>
                <Select value={categorie} onValueChange={setCategorie}>
                  <SelectTrigger id="charge-categorie"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {CHARGE_FIXE_CATEGORIES.map(c => (
                      <SelectItem key={c.value} value={c.value}>{c.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <label htmlFor="charge-commentaire" className="text-sm font-medium mb-1 block">
                  Commentaire <span className="text-muted-foreground text-xs">(optionnel)</span>
                </label>
                <Textarea id="charge-commentaire" rows={2} placeholder="Précision sur cette charge…" value={commentaire} onChange={e => setCommentaire(e.target.value)} />
              </div>
              <Button className="w-full" onClick={submit} disabled={submitting}>
                {submitting ? "…" : editing ? "Enregistrer" : "Ajouter la charge"}
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </CardContent>
    </Card>
  );
}

function ClotureBandeDialog({ detail, isReopen }: { detail: any; isReopen?: boolean }) {
  const [open, setOpen] = useState(false);
  const [dateCloture, setDateCloture] = useState(new Date().toISOString().split("T")[0]);
  const [submitting, setSubmitting] = useState(false);
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const totalVendus = (detail as any).totalVendus ?? 0;
  const tauxMortalite = detail.sujetsDepart > 0 ? ((detail.nombreDeces / detail.sujetsDepart) * 100).toFixed(1) : "0";
  const coutTotal = detail.totalDepenses + detail.chargesFixesTotal;
  const margeNette = detail.totalRecettes - coutTotal;
  const margeParSujetVendu = totalVendus > 0 ? margeNette / totalVendus : 0;

  async function submit() {
    setSubmitting(true);
    try {
      const base = import.meta.env.BASE_URL || "/";
      const path = isReopen ? "reouvrir" : "cloture";
      const res = await fetch(`${base}api/bandes/${detail.id}/${path}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(isReopen ? {} : { dateCloture }),
      });
      if (!res.ok) throw new Error((await res.json()).message || "Erreur");
      const payload = await res.json().catch(() => ({}));
      queryClient.invalidateQueries({ queryKey: getGetBandeQueryKey(detail.id) });
      queryClient.invalidateQueries({ queryKey: ["/api/bandes"] });
      if (!isReopen && payload?.warning) {
        toast({ title: "Bande clôturée — vérifications", description: payload.warning, variant: "destructive" });
      } else {
        toast({ title: isReopen ? "Bande rouverte" : "Bande clôturée" });
      }
      setOpen(false);
    } catch (e: any) {
      toast({ title: "Erreur", description: e.message, variant: "destructive" });
    } finally {
      setSubmitting(false);
    }
  }

  if (isReopen) {
    return (
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogTrigger asChild>
          <Button variant="outline" size="sm" className="gap-2"><RotateCcw className="h-4 w-4" />Rouvrir</Button>
        </DialogTrigger>
        <DialogContent>
          <DialogHeader><DialogTitle>Rouvrir la bande</DialogTitle></DialogHeader>
          <p className="text-sm text-muted-foreground">La bande {detail.nom} sera de nouveau active. Vous pourrez ajouter des dépenses, ventes et données techniques.</p>
          <Button onClick={submit} disabled={submitting} className="w-full">Confirmer la réouverture</Button>
        </DialogContent>
      </Dialog>
    );
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm" className="gap-2"><CheckCircle2 className="h-4 w-4" />Terminer la bande</Button>
      </DialogTrigger>
      <DialogContent className="max-w-lg">
        <DialogHeader><DialogTitle>Clôturer la bande {detail.nom}</DialogTitle></DialogHeader>
        <div className="space-y-3">
          {detail.sujetsRestants !== 0 && (
            <div className="p-3 rounded-lg bg-warning/10 border border-warning/25 text-sm text-warning">
              <Lock className="h-4 w-4 inline mr-1" />
              {detail.sujetsRestants > 0 ? (
                <>
                  <strong>{detail.sujetsRestants} sujet{detail.sujetsRestants > 1 ? "s" : ""} non comptabilisé{detail.sujetsRestants > 1 ? "s" : ""}</strong>
                  <div className="mt-1 text-xs">
                    {detail.sujetsDepart} au départ − {detail.nombreDeces} décès − {totalVendus} vendus = {detail.sujetsRestants} restants non expliqués.
                    Ajoutez les ventes ou mortalités manquantes, ou confirmez si intentionnel (consommation interne, dons, pertes…).
                  </div>
                </>
              ) : (
                <>
                  <strong>{Math.abs(detail.sujetsRestants)} sujet{Math.abs(detail.sujetsRestants) > 1 ? "s" : ""} en excès dans les ventes</strong>
                  <div className="mt-1 text-xs">
                    {detail.sujetsDepart} au départ − {detail.nombreDeces} décès − {totalVendus} vendus.
                    Vérifiez les saisies de ventes ou de mortalités.
                  </div>
                </>
              )}
            </div>
          )}
          <div className="rounded-lg border p-4 space-y-2 bg-muted/30">
            <div className="text-sm font-semibold mb-2">Mini-bilan</div>
            <div className="grid grid-cols-2 gap-2 text-sm">
              <div className="text-muted-foreground">Sujets vendus :</div>
              <div className="text-right font-medium">{totalVendus}</div>
              <div className="text-muted-foreground">Mortalité :</div>
              <div className="text-right font-medium">{detail.nombreDeces} ({tauxMortalite}%)</div>
              <div className="text-muted-foreground">Sujets restants :</div>
              <div className="text-right font-medium">{detail.sujetsRestants}</div>
              <div className="text-muted-foreground">Total dépenses :</div>
              <div className="text-right font-medium">{formatFCFA(coutTotal)}</div>
              <div className="text-muted-foreground">Total recettes :</div>
              <div className="text-right font-medium text-success">{formatFCFA(detail.totalRecettes)}</div>
              <div className="text-muted-foreground border-t pt-2">Marge nette :</div>
              <div className={`text-right font-semibold border-t pt-2 ${margeNette >= 0 ? 'text-success' : 'text-destructive'}`}>{formatFCFA(margeNette)}</div>
              {totalVendus > 0 && (
                <>
                  <div className="text-muted-foreground">Marge / sujet vendu :</div>
                  <div className="text-right text-xs text-muted-foreground">{formatFCFA(Math.round(margeParSujetVendu))}</div>
                </>
              )}
            </div>
          </div>
          <div>
            <label htmlFor="cloture-date" className="text-sm font-medium">Date de clôture</label>
            <Input id="cloture-date" type="date" value={dateCloture} onChange={e => setDateCloture(e.target.value)} className="mt-1" />
          </div>
          <p className="text-xs text-muted-foreground">Une fois clôturée, la bande sera intégrée aux moyennes historiques utilisées par le simulateur.</p>
          <Button onClick={submit} disabled={submitting} className="w-full">Confirmer la clôture</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

/**
 * BLOC A5 — Drawer mobile pour la navigation entre onglets de la bande.
 * Affiché uniquement sur mobile (md:hidden), il remplace les 10 onglets
 * empilés qui débordent sur petit écran.
 */
// Onglets de la fiche bande, dans l'ordre d'usage : le suivi quotidien d'abord,
// l'argent ensuite. Une seule liste pour la barre (bureau) et la feuille (mobile).
const ONGLETS_BANDE: Array<{ value: string; label: string; icon: typeof Info; groupe: string }> = [
  { value: "resume", label: "Vue d'ensemble", icon: Info, groupe: "" },
  { value: "mortalite", label: "Mortalité", icon: Skull, groupe: "Élevage" },
  { value: "pesees", label: "Pesées & IC", icon: Scale, groupe: "Élevage" },
  { value: "eau", label: "Eau", icon: Droplets, groupe: "Élevage" },
  { value: "vaccinations", label: "Vaccins", icon: Syringe, groupe: "Élevage" },
  { value: "traitements", label: "Traitements", icon: Pill, groupe: "Élevage" },
  { value: "journal", label: "Journal", icon: BookOpen, groupe: "Élevage" },
  { value: "depenses", label: "Dépenses", icon: Receipt, groupe: "Argent" },
  { value: "ventes", label: "Ventes", icon: ShoppingCart, groupe: "Argent" },
  { value: "charges", label: "Charges", icon: CheckSquare, groupe: "Argent" },
];
const debutDeGroupe = (i: number) => i > 0 && ONGLETS_BANDE[i].groupe !== ONGLETS_BANDE[i - 1].groupe;

function MobileTabsSheet({ activeTab, onChange }: { activeTab: string; onChange: (v: string) => void }) {
  const [open, setOpen] = useState(false);
  const current = ONGLETS_BANDE.find(t => t.value === activeTab) || ONGLETS_BANDE[0];
  const CurrentIcon = current.icon;
  return (
    <div className="md:hidden mb-4">
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetTrigger asChild>
          <Button variant="outline" className="w-full justify-between h-11">
            <span className="flex items-center gap-2">
              <CurrentIcon className="h-4 w-4" />
              <span className="font-medium">{current.label}</span>
            </span>
            <Menu className="h-4 w-4 text-muted-foreground" />
          </Button>
        </SheetTrigger>
        <SheetContent side="right" className="w-72 p-0">
          <SheetHeader className="p-4 border-b">
            <SheetTitle>Sections de la bande</SheetTitle>
            <SheetDescription className="sr-only">Choisissez la section à afficher pour cette bande</SheetDescription>
          </SheetHeader>
          <nav className="p-2 flex flex-col gap-1">
            {ONGLETS_BANDE.map((tab, i) => {
              const Icon = tab.icon;
              const active = tab.value === activeTab;
              return (
                <Fragment key={tab.value}>
                {debutDeGroupe(i) && (
                  <p className="px-3 pt-3 pb-1 text-xs font-medium text-muted-foreground">{tab.groupe}</p>
                )}
                <button
                  type="button"
                  aria-current={active ? "page" : undefined}
                  onClick={() => { onChange(tab.value); setOpen(false); }}
                  className={`flex items-center gap-3 px-3 py-3 rounded-md text-sm text-left transition-colors ${
                    active ? "bg-primary/10 text-primary font-semibold" : "hover:bg-muted text-foreground"
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  {tab.label}
                </button>
                </Fragment>
              );
            })}
          </nav>
        </SheetContent>
      </Sheet>
    </div>
  );
}

export default function BandeDetailView() {
  const params = useParams<{ id: string }>();
  const bandeId = Number(params.id);

  // BLOC 3 — phases d'élevage chargées dynamiquement depuis /api/parametres
  const [phases, setPhases] = useState<PhaseConfig[]>(DEFAULT_PHASES);
  useEffect(() => {
    let alive = true;
    preloadBrand().then(() => {
      if (alive) setPhases(getPhasesSync());
    });
    return () => { alive = false; };
  }, []);

  const { data: user } = useGetMe();
  const { data: bande, isLoading: isLoadingBande } = useGetBande(bandeId, {
    query: { enabled: !!bandeId, queryKey: getGetBandeQueryKey(bandeId) }
  });
  
  const { data: depenses } = useListBandeDepenses(bandeId);
  const { data: ventes } = useListBandeVentes(bandeId);
  const { data: chargesFixes } = useGetBandeChargesFixe(bandeId);
  const { data: depensesVente } = useListBandeDepensesVente(bandeId);
  const { data: mortaliteData } = useGetBandeMortalite(bandeId);
  const { data: peseesData } = useGetBandePesees(bandeId);
  const { data: consommationData } = useGetBandeConsommation(bandeId);
  const { data: vaccinationsData } = useGetBandeVaccinations(bandeId);
  const { data: eauData } = useConsommationEau(bandeId);
  const { data: traitementsData } = useTraitements(bandeId);
  const { data: observationsData } = useObservations(bandeId);
  const { data: referencePoids } = useReferencePoids();

  // Décomposition des charges fixes, dans le même ordre que le calcul serveur
  // (chargesFixesTotal = dépréciation matériel + imprévus + loyer + charges perso + amortissement actifs).
  const chargesFixesLignes = useMemo<ChargeFixeLigne[]>(() => {
    const cf = (chargesFixes || {}) as any;
    const det = (bande || {}) as any;
    const lignes: ChargeFixeLigne[] = [];
    const pousser = (id: string, designation: string, valeur: any) => {
      const montant = Number(valeur) || 0;
      if (montant > 0) lignes.push({ id, designation, montant });
    };
    // Taux affichés à partir des montants : ils sont paramétrables côté serveur.
    const taux = (part: any, base: any) => {
      const p = Number(part), b = Number(base);
      return b > 0 && p > 0 ? `${Math.round((p / b) * 100)} %` : null;
    };
    const tauxMateriel = taux(cf.valeurPerdueMateriel, det.valeurMaterielFixe);
    const tauxImprevus = taux(cf["imprévus"], det.totalDepenses);
    pousser("cf-materiel", `Dépréciation matériel fixe${tauxMateriel ? ` (${tauxMateriel})` : ""}`, cf.valeurPerdueMateriel);
    pousser("cf-actifs", "Amortissement actifs alloués", det.totalAmortissementActifs);
    pousser("cf-loyer", "Loyer", cf.loyer);
    pousser("cf-imprevus", `Imprévus${tauxImprevus ? ` (${tauxImprevus} des dépenses)` : ""}`, cf["imprévus"]);
    for (const c of (det.chargesCustom || [])) {
      pousser(`cf-custom-${c.id}`, c.designation || "Charge fixe", c.montant);
    }
    return lignes;
  }, [chargesFixes, bande]);

  const createDepense = useCreateBandeDepense();
  const updateDepense = useUpdateBandeDepense();
  const deleteDepense = useDeleteBandeDepense();
  const createVente = useCreateBandeVente();
  const updateVente = useUpdateBandeVente();
  const deleteVente = useDeleteBandeVente();
  const updateChargesFixes = useUpdateBandeChargesFixe();
  const updateBande = useUpdateBande();
  const createDepenseVente = useCreateBandeDepenseVente();
  const updateDepenseVente = useUpdateBandeDepenseVente();
  const deleteDepenseVente = useDeleteBandeDepenseVente();
  const createMortalite = useCreateBandeMortalite();
  const updateMortalite = useUpdateBandeMortalite();
  const deleteMortalite = useDeleteBandeMortalite();
  const createPesee = useCreateBandePesee();
  const deletePesee = useDeleteBandePesee();
  const createConsommation = useCreateBandeConsommation();
  const deleteConsommation = useDeleteBandeConsommation();
  const createVaccination = useCreateBandeVaccination();
  const updateVaccination = useUpdateBandeVaccination();
  const createEau = useCreateConsommationEau(bandeId);
  const deleteEau = useDeleteConsommationEau(bandeId);
  const createTraitement = useCreateTraitement(bandeId);
  const deleteTraitement = useDeleteTraitement(bandeId);
  const createObservation = useCreateObservation(bandeId);
  const deleteObservation = useDeleteObservation(bandeId);

  const queryClient = useQueryClient();
  const { toast } = useToast();

  const [activeTab, setActiveTab] = useOngletUrl(`/bandes/${bandeId}`, "resume", ONGLETS_BANDE.map(t => t.value));
  // Titre d'onglet : la bande et l'onglet ouvert, pour savoir où l'on se trouve.
  useEffect(() => {
    const nom = (bande as { nom?: string } | undefined)?.nom;
    if (!nom) return;
    const onglet = ONGLETS_BANDE.find(t => t.value === activeTab)?.label;
    setPageTitle(onglet ? `${nom} · ${onglet}` : nom);
  }, [bande, activeTab]);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [journalOpen, setJournalOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [dialogType, setDialogType] = useState<string>("");
  const [designationSuggestions, setDesignationSuggestions] = useState<DesignationSuggestion[]>([]);
  const [seuilValeurActif, setSeuilValeurActif] = useState<number>(50000);

  useEffect(() => {
    const base = import.meta.env.BASE_URL || "/";
    fetch(`${base}api/bandes/designations-suggestions`, { credentials: "include" })
      .then(r => r.ok ? r.json() : [])
      .then(data => {
        if (Array.isArray(data)) {
          // Compatibilité ancienne API (tableau de strings) et nouvelle (objets enrichis)
          const normalized: DesignationSuggestion[] = data.map((d: any) =>
            typeof d === "string" ? { designation: d } : d
          );
          setDesignationSuggestions(normalized);
        }
      })
      .catch(() => {});

    fetch(`${base}api/parametres`, { credentials: "include" })
      .then(r => r.ok ? r.json() : [])
      .then((data: any[]) => {
        if (Array.isArray(data)) {
          const p = data.find((x) => x.cle === "seuil_valeur_actif");
          if (p?.valeur) {
            const v = parseInt(p.valeur, 10);
            if (!isNaN(v)) setSeuilValeurActif(v);
          }
        }
      })
      .catch(() => {});
  }, []);

  const isReadOnly = user?.role === "investisseur" || user?.role === "lecteur";

  const today = new Date().toISOString().split("T")[0];
  const depenseForm = useForm<z.infer<typeof depenseSchema>>({
    resolver: zodResolver(depenseSchema),
    defaultValues: { date: today, designation: "", categorie: CreateBandeDepenseBodyCategorie.aliments, quantite: 1, prixUnitaire: 0 },
  });
  const venteForm = useForm<z.infer<typeof venteSchema>>({
    resolver: zodResolver(venteSchema),
    defaultValues: { date: today, quantiteVendue: 1, prixUnitaire: 0 },
  });
  const depenseVenteForm = useForm<z.infer<typeof depenseVenteSchema>>({
    resolver: zodResolver(depenseVenteSchema),
    defaultValues: { designation: "", montant: 0 },
  });
  const chargesFixesForm = useForm<z.infer<typeof chargesFixesSchema>>({
    resolver: zodResolver(chargesFixesSchema),
    defaultValues: { loyer: 0 },
  });
  const mortaliteForm = useForm<z.infer<typeof mortaliteSchema>>({
    resolver: zodResolver(mortaliteSchema),
    defaultValues: { date: today, ageJours: 1, decesJour: 0 },
  });
  const peseeForm = useForm<z.infer<typeof peseeSchema>>({
    resolver: zodResolver(peseeSchema),
    defaultValues: { date: today, ageJours: 1, poidsMoyenG: 0 },
  });
  const consommationForm = useForm<z.infer<typeof consommationSchema>>({
    resolver: zodResolver(consommationSchema),
    defaultValues: { date: today, quantiteKg: 0 },
  });
  const vaccinForm = useForm<z.infer<typeof vaccinSchema>>({
    resolver: zodResolver(vaccinSchema),
    defaultValues: { jourPrevu: 1, nom: "", description: "" },
  });
  const eauForm = useForm<z.infer<typeof eauSchema>>({
    resolver: zodResolver(eauSchema),
    defaultValues: { date: today, ageJours: 1, quantiteLitres: 0 },
  });
  const traitementForm = useForm<z.infer<typeof traitementSchema>>({
    resolver: zodResolver(traitementSchema),
    defaultValues: { date: today, ageJours: 1, produit: "", type: "traitement", dosage: "", observations: "" },
  });
  const observationForm = useForm<z.infer<typeof observationSchema>>({
    resolver: zodResolver(observationSchema),
    defaultValues: { date: today, ageJours: 1, contenu: "" },
  });

  const [loyerInitialized, setLoyerInitialized] = useState(false);
  if (chargesFixes && !loyerInitialized) {
    chargesFixesForm.reset({ loyer: chargesFixes.loyer });
    setLoyerInitialized(true);
  }

  const resetForms = () => {
    const td = new Date().toISOString().split("T")[0];
    // P5.2 : pré-remplit l'âge avec l'âge réel de la bande au lieu de 1
    const age = getAgeJours(detail?.dateDeDepart);
    depenseForm.reset({ date: td, designation: "", categorie: CreateBandeDepenseBodyCategorie.aliments, quantite: 1, prixUnitaire: 0 });
    venteForm.reset({ date: td, quantiteVendue: 1, prixUnitaire: 0 });
    depenseVenteForm.reset({ designation: "", montant: 0 });
    mortaliteForm.reset({ date: td, ageJours: age, decesJour: 0 });
    peseeForm.reset({ date: td, ageJours: age, poidsMoyenG: 0 });
    consommationForm.reset({ date: td, quantiteKg: 0 });
    vaccinForm.reset({ jourPrevu: 1, nom: "", description: "" });
    eauForm.reset({ date: td, ageJours: age, quantiteLitres: 0 });
    traitementForm.reset({ date: td, ageJours: age, produit: "", type: "traitement", dosage: "", observations: "" });
    observationForm.reset({ date: td, ageJours: age, contenu: "" });
    setEditingId(null);
    setDialogType("");
  };

  const invalidateBandeData = () => {
    queryClient.invalidateQueries({ queryKey: getGetBandeQueryKey(bandeId) });
    // Les imprévus et la dépréciation matériel sont calculés à partir du total
    // des dépenses : ce calcul doit être rafraîchi en même temps.
    queryClient.invalidateQueries({ queryKey: getGetBandeChargesFixeQueryKey(bandeId) });
  };

  const onDepenseSubmit = async (values: z.infer<typeof depenseSchema>) => {
    try {
      if (editingId) await updateDepense.mutateAsync({ id: bandeId, depenseId: editingId, data: values as any });
      else await createDepense.mutateAsync({ id: bandeId, data: values as any });
      queryClient.invalidateQueries({ queryKey: getListBandeDepensesQueryKey(bandeId) });
      invalidateBandeData();
      toast({ title: "Dépense enregistrée" });
      setIsDialogOpen(false);
      resetForms();
    } catch { /* BLOC A3 — toast global affiché par MutationCache */ }
  };

  const onVenteSubmit = async (values: z.infer<typeof venteSchema>) => {
    try {
      if (editingId) await updateVente.mutateAsync({ id: bandeId, venteId: editingId, data: values as any });
      else await createVente.mutateAsync({ id: bandeId, data: values as any });
      queryClient.invalidateQueries({ queryKey: getListBandeVentesQueryKey(bandeId) });
      invalidateBandeData();
      toast({ title: "Vente enregistrée" });
      setIsDialogOpen(false);
      resetForms();
    } catch { /* BLOC A3 — toast global affiché par MutationCache */ }
  };

  const onDepenseVenteSubmit = async (values: z.infer<typeof depenseVenteSchema>) => {
    try {
      if (editingId) await updateDepenseVente.mutateAsync({ id: bandeId, depenseId: editingId, data: values as any });
      else await createDepenseVente.mutateAsync({ id: bandeId, data: values as any });
      queryClient.invalidateQueries({ queryKey: getListBandeDepensesVenteQueryKey(bandeId) });
      invalidateBandeData();
      toast({ title: "Frais de vente enregistré" });
      setIsDialogOpen(false);
      resetForms();
    } catch { /* BLOC A3 — toast global affiché par MutationCache */ }
  };

  const onChargesFixesSubmit = async (values: z.infer<typeof chargesFixesSchema>) => {
    try {
      await updateChargesFixes.mutateAsync({ id: bandeId, data: values });
      queryClient.invalidateQueries({ queryKey: getGetBandeChargesFixeQueryKey(bandeId) });
      invalidateBandeData();
      setLoyerInitialized(false);
      toast({ title: "Charges fixes mises à jour" });
    } catch { /* BLOC A3 — toast global affiché par MutationCache */ }
  };

  const onMortaliteSubmit = async (values: z.infer<typeof mortaliteSchema>) => {
    try {
      if (editingId) await updateMortalite.mutateAsync({ id: bandeId, mortaliteId: editingId, data: values });
      else await createMortalite.mutateAsync({ id: bandeId, data: values });
      queryClient.invalidateQueries({ queryKey: getGetBandeMortaliteQueryKey(bandeId) });
      invalidateBandeData();
      toast({ title: editingId ? "Mortalité modifiée" : "Mortalité enregistrée" });
      setIsDialogOpen(false);
      resetForms();
    } catch { /* BLOC A3 — toast global affiché par MutationCache */ }
  };

  const onPeseeSubmit = async (values: z.infer<typeof peseeSchema>) => {
    try {
      await createPesee.mutateAsync({ id: bandeId, data: values });
      queryClient.invalidateQueries({ queryKey: getGetBandePeseesQueryKey(bandeId) });
      toast({ title: "Pesée enregistrée" });
      setIsDialogOpen(false);
      resetForms();
    } catch { /* BLOC A3 — toast global affiché par MutationCache */ }
  };

  const onConsommationSubmit = async (values: z.infer<typeof consommationSchema>) => {
    try {
      await createConsommation.mutateAsync({ id: bandeId, data: values });
      queryClient.invalidateQueries({ queryKey: getGetBandeConsommationQueryKey(bandeId) });
      toast({ title: "Consommation enregistrée" });
      setIsDialogOpen(false);
      resetForms();
    } catch { /* BLOC A3 — toast global affiché par MutationCache */ }
  };

  const onVaccinSubmit = async (values: z.infer<typeof vaccinSchema>) => {
    try {
      await createVaccination.mutateAsync({ id: bandeId, data: values });
      queryClient.invalidateQueries({ queryKey: getGetBandeVaccinationsQueryKey(bandeId) });
      toast({ title: "Vaccin ajouté" });
      setIsDialogOpen(false);
      resetForms();
    } catch { /* BLOC A3 — toast global affiché par MutationCache */ }
  };

  const onEauSubmit = async (values: z.infer<typeof eauSchema>) => {
    try {
      await createEau.mutateAsync(values);
      toast({ title: "Consommation d'eau enregistrée" });
      setIsDialogOpen(false);
      resetForms();
    } catch { /* BLOC A3 — toast global affiché par MutationCache */ }
  };

  const onTraitementSubmit = async (values: z.infer<typeof traitementSchema>) => {
    try {
      await createTraitement.mutateAsync(values);
      toast({ title: "Traitement enregistré" });
      setIsDialogOpen(false);
      resetForms();
    } catch { /* BLOC A3 — toast global affiché par MutationCache */ }
  };

  const onObservationSubmit = async (values: z.infer<typeof observationSchema>) => {
    try {
      await createObservation.mutateAsync(values);
      toast({ title: "Observation enregistrée" });
      setIsDialogOpen(false);
      resetForms();
    } catch { /* BLOC A3 — toast global affiché par MutationCache */ }
  };

  const handleMarkVaccinDone = async (vaccId: number) => {
    try {
      await updateVaccination.mutateAsync({ id: bandeId, vaccId, data: { fait: "oui", dateFait: new Date().toISOString().split("T")[0] } });
      queryClient.invalidateQueries({ queryKey: getGetBandeVaccinationsQueryKey(bandeId) });
      toast({ title: "Vaccin marqué comme fait" });
    } catch { /* BLOC A3 — toast global affiché par MutationCache */ }
  };

  const handleEdit = (item: any, type: 'depense' | 'vente' | 'depenseVente') => {
    setEditingId(item.id);
    if (type === 'depense') {
      const itemDate = item.date
        ? new Date(item.date).toISOString().split("T")[0]
        : new Date().toISOString().split("T")[0];
      depenseForm.reset({ date: itemDate, designation: item.designation, categorie: item.categorie as CreateBandeDepenseBodyCategorie, quantite: item.quantite, prixUnitaire: item.prixUnitaire });
    } else if (type === 'vente') {
      venteForm.reset({ date: new Date(item.date).toISOString().split("T")[0], quantiteVendue: item.quantiteVendue, prixUnitaire: item.prixUnitaire });
    } else if (type === 'depenseVente') {
      depenseVenteForm.reset({ designation: item.designation, montant: item.montant });
    }
    setIsDialogOpen(true);
  };

  const handleEditMortalite = (m: Record<string, unknown>) => {
    resetForms();
    setDialogType("mortalite");
    setEditingId(m.id as number);
    const brut = typeof m.date === "string" ? m.date : "";
    const date = /^\d{4}-\d{2}-\d{2}$/.test(brut) ? brut : new Date().toISOString().split("T")[0];
    mortaliteForm.reset({ date, ageJours: Number(m.ageJours) || 1, decesJour: Number(m.decesJour) || 0 });
    setIsDialogOpen(true);
  };

  const handleDelete = async (id: number, type: 'depense' | 'vente' | 'depenseVente') => {
    if (!(await confirmAction({
      title: "Supprimer cet élément ?",
      description: "Cette opération sera retirée du registre. Cette action est irréversible.",
      confirmText: "Supprimer",
      destructive: true,
    }))) return;
    try {
      if (type === 'depense') {
        await deleteDepense.mutateAsync({ id: bandeId, depenseId: id });
        queryClient.invalidateQueries({ queryKey: getListBandeDepensesQueryKey(bandeId) });
      } else if (type === 'vente') {
        await deleteVente.mutateAsync({ id: bandeId, venteId: id });
        queryClient.invalidateQueries({ queryKey: getListBandeVentesQueryKey(bandeId) });
      } else if (type === 'depenseVente') {
        await deleteDepenseVente.mutateAsync({ id: bandeId, depenseId: id });
        queryClient.invalidateQueries({ queryKey: getListBandeDepensesVenteQueryKey(bandeId) });
      }
      invalidateBandeData();
      toast({ title: "Élément supprimé" });
    } catch { /* BLOC A3 — toast global affiché par MutationCache */ }
  };

  // ⚠️ Tous les Hooks doivent être appelés AVANT les early returns conditionnels.
  const mortaliteItems = (mortaliteData || []) as unknown as Array<Record<string, unknown>>;
  const peseesItems = (peseesData || []) as unknown as Array<Record<string, unknown>>;
  const consResp = (consommationData || {}) as unknown as Record<string, unknown>;
  const consEntries = (consResp.entries || []) as Array<Record<string, unknown>>;
  const vaccinItems = (vaccinationsData || []) as unknown as Array<Record<string, unknown>>;
  const eauItems = (eauData || []) as unknown as Array<Record<string, unknown>>;
  const traitementItems = (traitementsData || []) as unknown as Array<Record<string, unknown>>;
  const observationItems = (observationsData || []) as unknown as Array<Record<string, unknown>>;
  const refPoids = (referencePoids || []) as Array<{ ageJours: number; poidsG: number }>;

  // BLOC 7 — Tri colonne pour les tableaux internes
  const mortaliteSorted = useSortable(mortaliteItems, "date", "desc");
  const peseesSorted = useSortable(peseesItems, "date", "desc");
  const eauSorted = useSortable(eauItems, "date", "desc");
  const traitementsSorted = useSortable(traitementItems, "date", "desc");
  const vaccinationsSorted = useSortable(vaccinItems, "jourPrevu", "asc");
  const consommationSorted = useSortable(consEntries, "date", "desc");
  const observationsSorted = useSortable(observationItems, "date", "desc");

  // BLOC B12-B13 — Pagination des tableaux principaux (25 lignes/page par défaut)
  const mortalitePaged = usePaged(mortaliteSorted.sorted);
  const vaccinationsPaged = usePaged(vaccinationsSorted.sorted);
  const eauPaged = usePaged(eauSorted.sorted);
  const traitementsPaged = usePaged(traitementsSorted.sorted);
  const peseesPaged = usePaged(peseesSorted.sorted);
  const consommationPaged = usePaged(consommationSorted.sorted);

  if (isLoadingBande) return <div className="min-h-[50vh] flex items-center justify-center text-muted-foreground">Chargement de la bande…</div>;
  if (!bande) return <div>Bande introuvable.</div>;

  const detail = bande as BandeDetail;

  const mortaliteParPhase = phases.map(phase => {
    const items = mortaliteItems.filter((m: any) => m.ageJours >= phase.min && m.ageJours <= phase.max);
    const totalDeces = items.reduce((s: number, m: any) => s + (m.decesJour || 0), 0);
    return { ...phase, totalDeces, count: items.length };
  }).filter(p => p.totalDeces > 0);

  const icParPhase = (() => {
    const result: Array<{ label: string; color: string; alimentKg: number; poidsGagne: number; ic: number | null }> = [];
    for (const phase of phases) {
      const alimentEntries = consEntries.filter((c: any) => {
        const d = new Date(c.date as string);
        const startDate = new Date(detail.dateDeDepart);
        const age = Math.floor((d.getTime() - startDate.getTime()) / 86400000) + 1;
        return age >= phase.min && age <= phase.max;
      });
      const alimentKg = alimentEntries.reduce((s: number, c: any) => s + (c.quantiteKg as number || 0), 0);

      const peseesPhase = peseesItems.filter((p: any) => p.ageJours >= phase.min && p.ageJours <= phase.max);
      const peseesPrev = peseesItems.filter((p: any) => p.ageJours < phase.min);
      const poidsDebut = peseesPrev.length > 0 ? (peseesPrev[peseesPrev.length - 1] as any).poidsMoyenG : 42;
      const poidsFin = peseesPhase.length > 0 ? (peseesPhase[peseesPhase.length - 1] as any).poidsMoyenG : null;
      const poidsGagne = poidsFin ? (poidsFin - poidsDebut) / 1000 : 0;
      const ic = poidsGagne > 0 && alimentKg > 0 ? alimentKg / (poidsGagne * (detail.sujetsRestants || 1)) : null;

      if (alimentKg > 0 || (peseesPhase.length > 0)) {
        result.push({ label: phase.label, color: phase.color, alimentKg, poidsGagne, ic: ic ? Math.round(ic * 100) / 100 : null });
      }
    }
    return result;
  })();

  const openDialog = (type: string) => {
    resetForms();
    setDialogType(type);
    setIsDialogOpen(true);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
      <div className="flex items-center gap-4">
        <Link href="/bandes" aria-label="Retour aux bandes" className={buttonVariants({ variant: "outline", size: "icon", className: "h-8 w-8" })}>
          <ArrowLeft className="h-4 w-4" />
        </Link>
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-semibold tracking-tight text-foreground">{detail.nom}</h1>
            {detail.statut === "active" && <span className="jour">J{getAgeJours(detail.dateDeDepart)}</span>}
            <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${detail.statut === 'active' ? 'bg-success/10 text-success' : 'bg-muted text-foreground'}`}>
              {detail.statut === 'active' ? 'Active' : 'Terminée'}
            </span>
          </div>
          <p className="text-muted-foreground mt-1 text-sm">
            N° {detail.numero} · {detail.sujetsDepart} au départ · {detail.sujetsRestants} restants
          </p>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-2">
            {!isReadOnly && detail.statut === "active" && (
              <Button
                size="sm"
                className="gap-2"
                onClick={() => setJournalOpen(true)}
                data-testid="button-saisir-journee"
              >
                <ClipboardList className="h-4 w-4" aria-hidden="true" />
                Saisir la journée
              </Button>
            )}
            {!isReadOnly && <ScanFiche
              bandeId={detail.id}
              bandeStartDate={detail.dateDeDepart}
              onDataSaved={() => {
                queryClient.invalidateQueries({ queryKey: getGetBandeMortaliteQueryKey(detail.id) });
                queryClient.invalidateQueries({ queryKey: getGetBandeConsommationQueryKey(detail.id) });
                queryClient.invalidateQueries({ queryKey: getGetBandePeseesQueryKey(detail.id) });
                queryClient.invalidateQueries({ queryKey: getGetBandeQueryKey(detail.id) });
                queryClient.invalidateQueries({ queryKey: ["consommation-eau", detail.id] });
                queryClient.invalidateQueries({ queryKey: ["traitements", detail.id] });
                queryClient.invalidateQueries({ queryKey: ["observations", detail.id] });
              }}
            />}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" size="sm" className="gap-2">
                  <Download className="h-4 w-4" aria-hidden="true" /> Exporter <ChevronDown className="h-3.5 w-3.5 text-muted-foreground" aria-hidden="true" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onSelect={() => generateRapportBande(
                  detail,
                  depenses || [],
                  ventes || [],
                  chargesFixes,
                  mortaliteItems,
                  peseesItems,
                  consResp,
                  (eauData as any) || [],
                  (traitementsData as any) || [],
                  (vaccinationsData as any) || [],
                )}>
                  <FileText className="h-4 w-4" aria-hidden="true" /> Rapport complet (PDF)
                </DropdownMenuItem>
                <DropdownMenuItem onSelect={() => exportBandePDF(detail, depenses || [], ventes || [], chargesFixes, mortaliteItems, peseesItems, consResp)}>
                  <Download className="h-4 w-4" aria-hidden="true" /> Synthèse (PDF)
                </DropdownMenuItem>
                <DropdownMenuItem onSelect={() => exportBandeExcel(detail, depenses || [], ventes || [], chargesFixes)}>
                  <Download className="h-4 w-4" aria-hidden="true" /> Tableur (Excel)
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
            {!isReadOnly && detail.statut === "active" && <ClotureBandeDialog detail={detail} />}
            {!isReadOnly && detail.statut === "terminee" && <ClotureBandeDialog detail={detail} isReopen />}
          </div>
      </div>

      {!isReadOnly && detail.statut === "active" && (
        <JournalDuJour
          bande={{ id: detail.id, nom: detail.nom, dateDeDepart: detail.dateDeDepart, statut: detail.statut }}
          open={journalOpen}
          onOpenChange={setJournalOpen}
          onSuccess={() => {
            queryClient.invalidateQueries({ queryKey: getGetBandeQueryKey(detail.id) });
            queryClient.invalidateQueries({ queryKey: getGetBandeMortaliteQueryKey(detail.id) });
            queryClient.invalidateQueries({ queryKey: getGetBandeConsommationQueryKey(detail.id) });
            queryClient.invalidateQueries({ queryKey: ["consommation-eau", detail.id] });
            queryClient.invalidateQueries({ queryKey: ["observations", detail.id] });
          }}
        />
      )}

      <Dialog open={isDialogOpen} onOpenChange={(open) => { setIsDialogOpen(open); if (!open) resetForms(); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {dialogType === "mortalite" && (editingId ? "Modifier l'entrée de mortalité" : "Ajouter une entrée de mortalité")}
              {dialogType === "pesee" && "Ajouter une pesée"}
              {dialogType === "consommation" && "Ajouter consommation aliment"}
              {dialogType === "vaccin" && "Ajouter un vaccin"}
              {dialogType === "eau" && "Ajouter consommation d'eau"}
              {dialogType === "traitement" && "Ajouter un traitement"}
              {dialogType === "observation" && "Ajouter une observation"}
              {dialogType === "depense" && (editingId ? "Modifier la dépense" : "Ajouter une dépense")}
              {dialogType === "vente" && (editingId ? "Modifier la vente" : "Enregistrer une vente")}
              {dialogType === "depenseVente" && (editingId ? "Modifier le frais" : "Ajouter un frais de vente")}
            </DialogTitle>
          </DialogHeader>

          {dialogType === "mortalite" && (
            <Form {...mortaliteForm}>
              <form onSubmit={mortaliteForm.handleSubmit(onMortaliteSubmit)} className="space-y-4">
                <FormField control={mortaliteForm.control} name="date" render={({ field }) => (
                  <FormItem><FormLabel required>Date</FormLabel><FormControl><Input type="date" {...field} /></FormControl><FormMessage /></FormItem>
                )} />
                {(() => {
                  // Deux lignes pour la même journée s'additionnent dans les cumuls :
                  // on signale l'entrée existante et on propose de la corriger.
                  const dateSaisie = mortaliteForm.watch("date");
                  const existante = mortaliteItems.find(
                    (m) => String(m.date) === dateSaisie && Number(m.id) !== editingId,
                  );
                  if (!existante) return null;
                  return (
                    <div className="rounded-md border border-warning/25 bg-warning/10 p-3 space-y-2">
                      <p className="text-sm text-warning">
                        Un enregistrement existe déjà pour cette date :{" "}
                        <strong>{String(existante.decesJour)} décès</strong> (J{String(existante.ageJours)}).
                        Une seconde ligne ne remplace pas la première — les deux s'additionnent dans les cumuls.
                      </p>
                      {!editingId && (
                        <Button type="button" variant="outline" size="sm" onClick={() => handleEditMortalite(existante)}>
                          <Pencil className="h-3.5 w-3.5 mr-1" /> Modifier cette entrée à la place
                        </Button>
                      )}
                    </div>
                  );
                })()}
                <FormField control={mortaliteForm.control} name="ageJours" render={({ field }) => (
                  <FormItem><FormLabel>Âge (jours)</FormLabel><FormControl><Input type="number" {...field} /></FormControl><FormMessage /></FormItem>
                )} />
                <FormField control={mortaliteForm.control} name="decesJour" render={({ field }) => (
                  <FormItem><FormLabel>Décès ce jour</FormLabel><FormControl><Input type="number" {...field} /></FormControl><FormMessage /></FormItem>
                )} />
                <Button type="submit" className="w-full">Enregistrer</Button>
              </form>
            </Form>
          )}

          {dialogType === "pesee" && (
            <Form {...peseeForm}>
              <form onSubmit={peseeForm.handleSubmit(onPeseeSubmit)} className="space-y-4">
                <FormField control={peseeForm.control} name="date" render={({ field }) => (
                  <FormItem><FormLabel required>Date</FormLabel><FormControl><Input type="date" {...field} /></FormControl><FormMessage /></FormItem>
                )} />
                <FormField control={peseeForm.control} name="ageJours" render={({ field }) => (
                  <FormItem><FormLabel>Âge (jours)</FormLabel><FormControl><Input type="number" {...field} /></FormControl><FormMessage /></FormItem>
                )} />
                <FormField control={peseeForm.control} name="poidsMoyenG" render={({ field }) => (
                  <FormItem><FormLabel>Poids moyen (g)</FormLabel><FormControl><Input type="number" {...field} /></FormControl><FormMessage /></FormItem>
                )} />
                <div className="grid grid-cols-2 gap-4">
                  <FormField control={peseeForm.control} name="poidsMinG" render={({ field }) => (
                    <FormItem><FormLabel>Poids min (g) — optionnel</FormLabel><FormControl><Input type="number" {...field} value={field.value ?? ""} /></FormControl><FormMessage /></FormItem>
                  )} />
                  <FormField control={peseeForm.control} name="poidsMaxG" render={({ field }) => (
                    <FormItem><FormLabel>Poids max (g) — optionnel</FormLabel><FormControl><Input type="number" {...field} value={field.value ?? ""} /></FormControl><FormMessage /></FormItem>
                  )} />
                </div>
                <p className="text-xs text-muted-foreground">Le coefficient de variation (CV) sera calculé automatiquement si min et max sont renseignés. Cible : CV &lt; 10 %.</p>
                <FormField control={peseeForm.control} name="objectifPoidsG" render={({ field }) => (
                  <FormItem><FormLabel>Objectif poids (g) - optionnel</FormLabel><FormControl><Input type="number" {...field} value={field.value ?? ""} /></FormControl><FormMessage /></FormItem>
                )} />
                <Button type="submit" className="w-full">Enregistrer</Button>
              </form>
            </Form>
          )}

          {dialogType === "consommation" && (
            <Form {...consommationForm}>
              <form onSubmit={consommationForm.handleSubmit(onConsommationSubmit)} className="space-y-4">
                <FormField control={consommationForm.control} name="date" render={({ field }) => (
                  <FormItem><FormLabel required>Date</FormLabel><FormControl><Input type="date" {...field} /></FormControl><FormMessage /></FormItem>
                )} />
                <FormField control={consommationForm.control} name="quantiteKg" render={({ field }) => (
                  <FormItem><FormLabel>Quantité aliment (kg)</FormLabel><FormControl><Input type="number" step="0.1" {...field} /></FormControl><FormMessage /></FormItem>
                )} />
                <Button type="submit" className="w-full">Enregistrer</Button>
              </form>
            </Form>
          )}

          {dialogType === "vaccin" && (
            <Form {...vaccinForm}>
              <form onSubmit={vaccinForm.handleSubmit(onVaccinSubmit)} className="space-y-4">
                <FormField control={vaccinForm.control} name="jourPrevu" render={({ field }) => (
                  <FormItem><FormLabel>Jour prévu (J+)</FormLabel><FormControl><Input type="number" {...field} /></FormControl><FormMessage /></FormItem>
                )} />
                <FormField control={vaccinForm.control} name="nom" render={({ field }) => (
                  <FormItem><FormLabel required>Nom du vaccin</FormLabel><FormControl><Input {...field} /></FormControl><FormMessage /></FormItem>
                )} />
                <FormField control={vaccinForm.control} name="description" render={({ field }) => (
                  <FormItem><FormLabel>Description (optionnel)</FormLabel><FormControl><Textarea {...field} /></FormControl><FormMessage /></FormItem>
                )} />
                <Button type="submit" className="w-full">Enregistrer</Button>
              </form>
            </Form>
          )}

          {dialogType === "eau" && (
            <Form {...eauForm}>
              <form onSubmit={eauForm.handleSubmit(onEauSubmit)} className="space-y-4">
                <FormField control={eauForm.control} name="date" render={({ field }) => (
                  <FormItem><FormLabel required>Date</FormLabel><FormControl><Input type="date" {...field} /></FormControl><FormMessage /></FormItem>
                )} />
                <FormField control={eauForm.control} name="ageJours" render={({ field }) => (
                  <FormItem><FormLabel>Jour (J+)</FormLabel><FormControl><Input type="number" {...field} /></FormControl><FormMessage /></FormItem>
                )} />
                <FormField control={eauForm.control} name="quantiteLitres" render={({ field }) => (
                  <FormItem><FormLabel>Quantité (litres)</FormLabel><FormControl><Input type="number" step="0.1" {...field} /></FormControl><FormMessage /></FormItem>
                )} />
                <Button type="submit" className="w-full">Enregistrer</Button>
              </form>
            </Form>
          )}

          {dialogType === "traitement" && (
            <Form {...traitementForm}>
              <form onSubmit={traitementForm.handleSubmit(onTraitementSubmit)} className="space-y-4">
                <FormField control={traitementForm.control} name="date" render={({ field }) => (
                  <FormItem><FormLabel required>Date</FormLabel><FormControl><Input type="date" {...field} /></FormControl><FormMessage /></FormItem>
                )} />
                <FormField control={traitementForm.control} name="ageJours" render={({ field }) => (
                  <FormItem><FormLabel>Jour (J+)</FormLabel><FormControl><Input type="number" {...field} /></FormControl><FormMessage /></FormItem>
                )} />
                <FormField control={traitementForm.control} name="produit" render={({ field }) => (
                  <FormItem><FormLabel required>Produit</FormLabel><FormControl><Input placeholder="ex: Anticoc, Bipestos…" {...field} /></FormControl><FormMessage /></FormItem>
                )} />
                <FormField control={traitementForm.control} name="type" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Type</FormLabel>
                    <Select onValueChange={field.onChange} defaultValue={field.value}>
                      <FormControl><SelectTrigger><SelectValue /></SelectTrigger></FormControl>
                      <SelectContent>
                        <SelectItem value="traitement">Traitement</SelectItem>
                        <SelectItem value="vaccin">Vaccin</SelectItem>
                        <SelectItem value="complement">Complément</SelectItem>
                        <SelectItem value="preventif">Préventif</SelectItem>
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )} />
                <FormField control={traitementForm.control} name="dosage" render={({ field }) => (
                  <FormItem><FormLabel>Dosage (optionnel)</FormLabel><FormControl><Input placeholder="ex: 1g/L" {...field} /></FormControl><FormMessage /></FormItem>
                )} />
                <FormField control={traitementForm.control} name="observations" render={({ field }) => (
                  <FormItem><FormLabel>Observations (optionnel)</FormLabel><FormControl><Textarea {...field} /></FormControl><FormMessage /></FormItem>
                )} />
                <Button type="submit" className="w-full">Enregistrer</Button>
              </form>
            </Form>
          )}

          {dialogType === "observation" && (
            <Form {...observationForm}>
              <form onSubmit={observationForm.handleSubmit(onObservationSubmit)} className="space-y-4">
                <FormField control={observationForm.control} name="date" render={({ field }) => (
                  <FormItem><FormLabel required>Date</FormLabel><FormControl><Input type="date" {...field} /></FormControl><FormMessage /></FormItem>
                )} />
                <FormField control={observationForm.control} name="ageJours" render={({ field }) => (
                  <FormItem><FormLabel>Jour (J+)</FormLabel><FormControl><Input type="number" {...field} /></FormControl><FormMessage /></FormItem>
                )} />
                <FormField control={observationForm.control} name="contenu" render={({ field }) => (
                  <FormItem><FormLabel>Observation</FormLabel><FormControl><Textarea placeholder="Notes du jour…" {...field} /></FormControl><FormMessage /></FormItem>
                )} />
                <Button type="submit" className="w-full">Enregistrer</Button>
              </form>
            </Form>
          )}

          {dialogType === "depense" && (
            <Form {...depenseForm}>
              <form onSubmit={depenseForm.handleSubmit(onDepenseSubmit)} className="space-y-4">
                <FormField control={depenseForm.control} name="date" render={({ field }) => (
                  <FormItem><FormLabel required>Date</FormLabel><FormControl><Input type="date" {...field} /></FormControl><FormMessage /></FormItem>
                )} />
                <FormField control={depenseForm.control} name="categorie" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Catégorie</FormLabel>
                    <Select onValueChange={field.onChange} value={field.value} defaultValue={field.value}>
                      <FormControl><SelectTrigger><SelectValue placeholder="Sélectionner" /></SelectTrigger></FormControl>
                      <SelectContent>
                        {[
                          { value: "poussins", label: "Poussins" },
                          { value: "aliments", label: "Aliments" },
                          { value: "prophylaxie", label: "Prophylaxie" },
                          { value: "transport", label: "Transport" },
                          { value: "main_oeuvre", label: "Main-d'œuvre" },
                          { value: "energie", label: "Énergie (électricité, bois, gaz)" },
                          { value: "equipement", label: "Équipement & petit matériel" },
                          { value: "nettoyage", label: "Nettoyage & vide sanitaire" },
                          { value: "autre", label: "Autre" },
                        ].map(c => (
                          <SelectItem key={c.value} value={c.value}>{c.label}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )} />
                <FormField control={depenseForm.control} name="designation" render={({ field }) => {
                  // Recherche prix moyen pour la désignation courante
                  const norm = normalizeStr(field.value || "");
                  const matched = designationSuggestions.find(s => normalizeStr(s.designation) === norm);
                  const prixMoyenConnu = matched?.prixMoyen;
                  const frequence = matched?.frequence ?? 0;
                  return (
                    <FormItem>
                      <FormLabel required>Désignation</FormLabel>
                      <FormControl>
                        <DesignationCombobox
                          value={field.value}
                          onChange={field.onChange}
                          onSelectSuggestion={(s) => {
                            // Pré-remplir le prix unitaire avec le prix moyen historique
                            if (s.prixMoyen && s.prixMoyen > 0) {
                              depenseForm.setValue("prixUnitaire", Math.round(s.prixMoyen));
                            }
                            // Pré-remplir la catégorie uniquement si l'enum frontend
                            // la connaît (sinon Zod rejette le formulaire avec un
                            // message cryptique pour des valeurs legacy comme "medicaments").
                            const validCats = Object.values(CreateBandeDepenseBodyCategorie) as string[];
                            if (s.categorie && validCats.includes(s.categorie)) {
                              depenseForm.setValue("categorie", s.categorie as CreateBandeDepenseBodyCategorie);
                            }
                          }}
                          suggestions={designationSuggestions}
                          placeholder="Ex: Aliment démarrage"
                        />
                      </FormControl>
                      {prixMoyenConnu && prixMoyenConnu > 0 && frequence > 0 && (
                        <p className="text-xs text-muted-foreground">
                          Prix habituel : {formatFCFA(Math.round(prixMoyenConnu))} (basé sur {frequence} saisie{frequence > 1 ? "s" : ""} précédente{frequence > 1 ? "s" : ""})
                        </p>
                      )}
                      <FormMessage />
                    </FormItem>
                  );
                }} />
                <ChampsQuantitePrix form={depenseForm} />
                {/* BLOC 3 — alerte "devrait être un actif" */}
                {(() => {
                  const designation = depenseForm.watch("designation");
                  const quantite = Number(depenseForm.watch("quantite") || 0);
                  const prixU = Number(depenseForm.watch("prixUnitaire") || 0);
                  const norm = normalizeStr(designation || "");
                  const ressembleActif = !!norm && DESIGNATIONS_ACTIFS_POTENTIELS.some(d => norm.includes(d));
                  const montant = quantite * prixU;
                  const depasseSeuil = montant >= seuilValeurActif;
                  if (!ressembleActif || !depasseSeuil) return null;
                  return (
                    <div className="border border-border bg-muted rounded-md p-3 mt-2 text-sm">
                      <div className="font-semibold text-foreground mb-1">Cet équipement devrait-il être un actif ?</div>
                      <div className="text-muted-foreground">
                        <strong>{designation}</strong> à {formatFCFA(montant)} dépasse le seuil de {formatFCFA(seuilValeurActif)}.
                        Les équipements durables (mangeoires, abreuvoirs, balance…) sont mieux gérés comme des <strong>Actifs amortissables</strong> :
                        leur coût est réparti sur plusieurs bandes plutôt que chargé en une seule fois.
                      </div>
                      <div className="mt-2 flex items-center gap-3 flex-wrap">
                        <Link href="/infrastructure">
                          <a className="text-muted-foreground underline text-sm font-medium">→ Enregistrer dans Infrastructure → Actifs</a>
                        </Link>
                        <span className="text-muted-foreground text-xs">(ou continuer ici si c'est intentionnel)</span>
                      </div>
                    </div>
                  );
                })()}
                <Button type="submit" className="w-full">Enregistrer</Button>
              </form>
            </Form>
          )}

          {dialogType === "vente" && (
            <Form {...venteForm}>
              <form onSubmit={venteForm.handleSubmit(onVenteSubmit)} className="space-y-4">
                <FormField control={venteForm.control} name="date" render={({ field }) => (
                  <FormItem><FormLabel required>Date</FormLabel><FormControl><Input type="date" {...field} /></FormControl><FormMessage /></FormItem>
                )} />
                <div className="grid grid-cols-2 gap-4">
                  <FormField control={venteForm.control} name="quantiteVendue" render={({ field }) => (
                    <FormItem><FormLabel>Quantité vendue</FormLabel><FormControl><Input type="number" {...field} /></FormControl><FormMessage /></FormItem>
                  )} />
                  <FormField control={venteForm.control} name="prixUnitaire" render={({ field }) => (
                    <FormItem><FormLabel>Prix unitaire (FCFA)</FormLabel><FormControl><Input type="number" {...field} /></FormControl><FormMessage /></FormItem>
                  )} />
                </div>
                <Button type="submit" className="w-full">Enregistrer</Button>
              </form>
            </Form>
          )}

          {dialogType === "depenseVente" && (
            <Form {...depenseVenteForm}>
              <form onSubmit={depenseVenteForm.handleSubmit(onDepenseVenteSubmit)} className="space-y-4">
                <FormField control={depenseVenteForm.control} name="designation" render={({ field }) => (
                  <FormItem><FormLabel required>Désignation</FormLabel><FormControl><Input placeholder="ex: Ticket, Sanitaire…" {...field} /></FormControl><FormMessage /></FormItem>
                )} />
                <FormField control={depenseVenteForm.control} name="montant" render={({ field }) => (
                  <FormItem><FormLabel>Montant (FCFA)</FormLabel><FormControl><Input type="number" {...field} /></FormControl><FormMessage /></FormItem>
                )} />
                <Button type="submit" className="w-full">Enregistrer</Button>
              </form>
            </Form>
          )}
        </DialogContent>
      </Dialog>

      <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
        {/* BLOC A5 — Sheet mobile : navigation par drawer pour les écrans étroits */}
        <MobileTabsSheet activeTab={activeTab} onChange={setActiveTab} />
        {/* Trois familles d'onglets : la vue d'ensemble, le suivi de l'élevage, l'argent. */}
        <TabsList className="hidden md:flex flex-wrap items-end justify-start w-full h-auto bg-transparent p-0 mb-6 gap-x-5 gap-y-2 rounded-none border-b border-border">
          {ONGLETS_BANDE.map((tab, i) => {
            const Icon = tab.icon;
            const debut = i === 0 || debutDeGroupe(i);
            return (
              <Fragment key={tab.value}>
                {debut && tab.groupe && (
                  <span aria-hidden="true" className="self-center pl-2 text-[11px] font-medium text-muted-foreground border-l border-border h-4 flex items-center">{tab.groupe}</span>
                )}
                <TabsTrigger
                  value={tab.value}
                  className="relative -mb-px h-9 rounded-none border-b-2 border-transparent bg-transparent px-0 gap-1.5 text-sm text-muted-foreground shadow-none data-[state=active]:border-primary data-[state=active]:bg-transparent data-[state=active]:text-foreground data-[state=active]:shadow-none hover:text-foreground"
                >
                  <Icon className="h-4 w-4 hidden xl:block" aria-hidden="true" /><span>{tab.label}</span>
                </TabsTrigger>
              </Fragment>
            );
          })}
        </TabsList>

        <TabsContent value="resume" className="space-y-6">
          
          {(() => {
            const totalVendus = (detail as any).totalVendus ?? 0;
            const dernierePesee = peseesItems.length > 0 ? peseesItems[peseesItems.length - 1] as any : null;
            const poidsActuelG = dernierePesee?.poidsMoyenG ?? null;
            const sujetsVivantsTotaux = (detail.sujetsRestants || 0) + (totalVendus || 0);
            // Coût d'aujourd'hui ÷ poids d'aujourd'hui : sans pesée de moins de 7 jours,
            // le poids ne correspond plus aux coûts et le chiffre n'est pas donné.
            const peseeAncienne = detail.statut === "active" && dernierePesee != null
              && getAgeJours(detail.dateDeDepart) - (dernierePesee.ageJours as number) > 7;
            const coutRevientKgVif = (!peseeAncienne && poidsActuelG && poidsActuelG > 0 && sujetsVivantsTotaux > 0)
              ? Math.round((detail.totalDepenses + detail.chargesFixesTotal) / ((sujetsVivantsTotaux * poidsActuelG) / 1000))
              : null;

            const poidsVenteTarget = 2000;
            let estimVente: { joursRestants: number; datePrevue: string } | null = null;
            if (peseesItems.length >= 2 && poidsActuelG && poidsActuelG < poidsVenteTarget) {
              const first = peseesItems[0] as any;
              const last = peseesItems[peseesItems.length - 1] as any;
              const gainTotal = last.poidsMoyenG - first.poidsMoyenG;
              const joursTotal = last.ageJours - first.ageJours;
              if (gainTotal > 0 && joursTotal > 0) {
                const gainParJour = gainTotal / joursTotal;
                const joursRestants = Math.ceil((poidsVenteTarget - last.poidsMoyenG) / gainParJour);
                if (joursRestants > 0 && joursRestants < 90) {
                  const datePrevue = new Date(detail.dateDeDepart + "T00:00:00");
                  datePrevue.setDate(datePrevue.getDate() + last.ageJours + joursRestants - 1);
                  estimVente = { joursRestants, datePrevue: datePrevue.toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric' }) };
                }
              }
            }

            const tauxMortalite = detail.sujetsDepart > 0 ? ((detail.nombreDeces / detail.sujetsDepart) * 100).toFixed(1) : "0";

            return (
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                <Card className="shadow-sm">
                  <CardHeader className="pb-2"><CardTitle className="text-sm font-medium text-muted-foreground">Sujets restants</CardTitle></CardHeader>
                  <CardContent>
                    <div className="text-2xl font-semibold text-foreground">{detail.sujetsRestants}</div>
                    <div className="text-xs text-muted-foreground mt-1 space-y-0.5">
                      <p>{detail.sujetsDepart} départ − {detail.nombreDeces} décès ({tauxMortalite}%)</p>
                      {totalVendus > 0 && <p>− {totalVendus} vendus</p>}
                    </div>
                    {estimVente && (
                      <p className="text-xs text-primary mt-1 font-medium">Vente ~dans {estimVente.joursRestants}j ({estimVente.datePrevue})</p>
                    )}
                  </CardContent>
                </Card>
                <Card className="shadow-sm">
                  <CardHeader className="pb-2"><CardTitle className="text-sm font-medium text-muted-foreground">Coût de production</CardTitle></CardHeader>
                  <CardContent>
                    <div className="text-2xl font-semibold text-foreground">{formatFCFA(detail.totalDepenses + detail.chargesFixesTotal)}</div>
                    <p className="text-xs text-muted-foreground mt-1">Coût / sujet départ : {formatFCFA((detail as any).coutParSujetDepart ?? detail.coutParSujet)}</p>
                    {(detail as any).coutParSujetVivant != null && (
                      <p className="text-xs text-muted-foreground">Coût / sujet vivant : {formatFCFA((detail as any).coutParSujetVivant)}</p>
                    )}
                    {coutRevientKgVif && <p className="text-xs text-muted-foreground">Revient / kg vif : {formatFCFA(coutRevientKgVif)}</p>}
                    {peseeAncienne && (
                      <p className="text-xs text-warning">Revient / kg vif : pesée à faire (dernière à J{dernierePesee.ageJours})</p>
                    )}
                  </CardContent>
                </Card>
                <Card className="shadow-sm">
                  <CardHeader className="pb-2"><CardTitle className="text-sm font-medium text-muted-foreground">Recettes brutes</CardTitle></CardHeader>
                  <CardContent>
                    <div className="text-2xl font-semibold text-foreground">{formatFCFA(detail.totalRecettes)}</div>
                    {totalVendus > 0 && <p className="text-xs text-muted-foreground mt-1">{totalVendus} poulets vendus</p>}
                  </CardContent>
                </Card>
                <Card className="shadow-sm">
                  <CardHeader className="pb-2"><CardTitle className="text-sm font-medium text-muted-foreground">Bénéfice net</CardTitle></CardHeader>
                  <CardContent>
                    <div className={`text-2xl font-semibold ${detail.beneficeNet >= 0 ? 'text-success' : 'text-destructive'}`}>{formatFCFA(detail.beneficeNet)}</div>
                    <p className="text-xs text-muted-foreground mt-1">Sans charges : {formatFCFA(detail.beneficeNetSansCharges)}</p>
                  </CardContent>
                </Card>
              </div>
            );
          })()}

          {(() => {
            const CAT_LABELS: Record<string, string> = {
              poussins: "Poussins",
              aliments: "Aliments",
              concentre: "Concentré",
              prophylaxie: "Prophylaxie",
              medicaments: "Prophylaxie",
              veterinaire: "Prophylaxie",
              carburant: "Carburant",
              salaires: "Salaires",
              transport: "Transport",
              main_oeuvre: "Main-d'oeuvre",
              autre: "Autre",
            };
            const catTotals: Record<string, number> = {};
            (depenses || []).forEach((d: any) => {
              const cat = CAT_LABELS[d.categorie] || d.categorie?.replace('_', ' ') || 'Autre';
              catTotals[cat] = (catTotals[cat] || 0) + (d.montant || 0);
            });
            if (detail.chargesFixesTotal > 0) catTotals["Charges fixes"] = detail.chargesFixesTotal;
            const pieData = Object.entries(catTotals).map(([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value);
            const COLORS = SERIES;
            if (pieData.length === 0) return null;
            const total = pieData.reduce((s, d) => s + d.value, 0);
            return (
              <Card>
                <CardHeader><CardTitle className="text-base font-semibold">Répartition des coûts</CardTitle></CardHeader>
                <CardContent>
                  <div className="grid md:grid-cols-2 gap-6 items-center">
                    <Graphique>
                      <ResponsiveContainer width="100%" height={280}>
                        <PieChart>
                          <Pie data={pieData} cx="50%" cy="50%" innerRadius={60} outerRadius={110} dataKey="value" paddingAngle={2} label={false} labelLine={false}>
                            {pieData.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} stroke="hsl(var(--card))" strokeWidth={2} />)}
                          </Pie>
                          <Tooltip formatter={(v: number) => formatFCFA(v)} />
                        </PieChart>
                      </ResponsiveContainer>
                    </Graphique>
                    <div className="space-y-2">
                      {pieData.map((entry, i) => (
                        <div key={entry.name} className="flex items-center justify-between gap-3 py-1.5 border-b last:border-0">
                          <div className="flex items-center gap-2">
                            <div className="w-3 h-3 rounded-full flex-shrink-0" style={{ backgroundColor: COLORS[i % COLORS.length] }} />
                            <span className="text-sm">{entry.name}</span>
                          </div>
                          <div className="text-right">
                            <span className="text-sm font-medium">{formatFCFA(entry.value)}</span>
                            <span className="text-xs text-muted-foreground ml-2">({(entry.value / total * 100).toFixed(0)}%)</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })()}
        </TabsContent>

        <TabsContent value="depenses">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-base font-semibold">Dépenses de Production</CardTitle>
              {!isReadOnly && <Button size="sm" className="gap-2" onClick={() => { resetForms(); setDialogType("depense"); setIsDialogOpen(true); }}><Plus className="w-4 h-4" /> Ajouter</Button>}
            </CardHeader>
            <CardContent className="p-0">
              <DepensesGroupedTable
                items={(depenses || []) as any}
                isReadOnly={isReadOnly}
                onEdit={(item) => { setDialogType("depense"); handleEdit(item, 'depense'); }}
                onDelete={(id) => handleDelete(id, 'depense')}
                onExportPDF={(rows, charges) => exportDepensesPDF(detail, rows, charges)}
                chargesFixes={chargesFixesLignes}
                onVoirCharges={() => setActiveTab("charges")}
              />
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="ventes" className="space-y-6">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-base font-semibold">Ventes de poulets</CardTitle>
              {!isReadOnly && (
                <div className="flex gap-2">
                  {detail.statut === "active" && (
                    <ScanVentes
                      bandeId={detail.id}
                      sujetsRestants={detail.sujetsRestants}
                      onImported={() => {
                        queryClient.invalidateQueries({ queryKey: getListBandeVentesQueryKey(detail.id) });
                        queryClient.invalidateQueries({ queryKey: getGetBandeQueryKey(detail.id) });
                      }}
                    />
                  )}
                  <Button size="sm" className="gap-2" onClick={() => { resetForms(); setDialogType("vente"); setIsDialogOpen(true); }}><Plus className="w-4 h-4" /> Vendre</Button>
                </div>
              )}
            </CardHeader>
            <CardContent className="p-0">
              <VentesGroupedTable
                items={(ventes || []) as any}
                isReadOnly={isReadOnly}
                onEdit={(item) => { setDialogType("vente"); handleEdit(item, 'vente'); }}
                onDelete={(id) => handleDelete(id, 'vente')}
              />
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-base font-semibold">Frais de vente</CardTitle>
              {!isReadOnly && <Button size="sm" variant="outline" className="gap-2" onClick={() => { resetForms(); setDialogType("depenseVente"); setIsDialogOpen(true); }}><Plus className="w-4 h-4" /> Ajouter frais</Button>}
            </CardHeader>
            <CardContent>
              <div className="border rounded-md overflow-hidden">
                <Table>
                  <TableHeader><TableRow className="bg-muted/30"><TableHead>Désignation</TableHead><TableHead className="text-right">Montant</TableHead>{!isReadOnly && <TableHead className="text-right w-24">Actions</TableHead>}</TableRow></TableHeader>
                  <TableBody>
                    {depensesVente?.length === 0 ? (
                      <TableRow><TableCell colSpan={3} className="text-center py-6 text-muted-foreground">Aucun frais enregistré</TableCell></TableRow>
                    ) : (
                      depensesVente?.map(item => (
                        <TableRow key={item.id}>
                          <TableCell className="font-medium">{item.designation}</TableCell>
                          <TableCell className="text-right font-medium text-destructive">{formatFCFA(item.montant)}</TableCell>
                          {!isReadOnly && (
                            <TableCell className="text-right">
                              <div className="flex justify-end gap-1">
                                <Button variant="ghost" size="icon" aria-label={`Modifier ${item.designation}`} className="h-8 w-8" onClick={() => { setDialogType("depenseVente"); handleEdit(item, 'depenseVente'); }}><Pencil className="h-4 w-4" /></Button>
                                <Button variant="ghost" size="icon" aria-label={`Supprimer ${item.designation}`} className="h-8 w-8 text-destructive" onClick={() => handleDelete(item.id, 'depenseVente')}><Trash2 className="h-4 w-4" /></Button>
                              </div>
                            </TableCell>
                          )}
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="mortalite" className="space-y-6">
          {mortaliteItems.length > 0 && (
            <>
              <Card>
                <CardHeader><CardTitle className="text-base font-semibold">Courbe de mortalité</CardTitle></CardHeader>
                <CardContent>
                  <Graphique resume={[resumeSerie("Décès par jour", mortaliteItems.map((m: any) => ({ x: `J${m.ageJours}`, y: m.decesJour }))), resumeSerie("Taux de mortalité cumulé", mortaliteItems.map((m: any) => ({ x: `J${m.ageJours}`, y: m.tauxMortalite })), (v) => `${v.toLocaleString("fr-FR")} %`)].join(" ")}>
                    <ResponsiveContainer width="100%" height={250}>
                      <ComposedChart data={mortaliteItems.map((m: any) => ({ jour: `J${m.ageJours}`, deces: m.decesJour, cumules: m.decesCumules, taux: m.tauxMortalite }))}>
                        <CartesianGrid strokeDasharray="3 3" />
                        <XAxis dataKey="jour" />
                        <YAxis yAxisId="left" />
                        <YAxis yAxisId="right" orientation="right" unit="%" />
                        <Tooltip />
                        <Legend formatter={legendeLisible} />
                        <Bar yAxisId="left" dataKey="deces" name="Décès / jour" fill={LATERITE} />
                        <Line yAxisId="right" type="monotone" dataKey="taux" name="Taux cumulé %" stroke={NEUTRE} strokeWidth={2} dot={{ r: 3 }} />
                      </ComposedChart>
                    </ResponsiveContainer>
                  </Graphique>
                </CardContent>
              </Card>

              {mortaliteParPhase.length > 0 && (
                <Card>
                  <CardHeader><CardTitle className="text-base font-semibold">Analyse par phase</CardTitle></CardHeader>
                  <CardContent>
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                      {mortaliteParPhase.map(phase => {
                        const taux = detail.sujetsDepart > 0 ? ((phase.totalDeces / detail.sujetsDepart) * 100).toFixed(1) : "0";
                        return (
                          <div key={phase.nom} className="p-4 rounded-lg border" style={{ borderLeftColor: phase.color, borderLeftWidth: 4 }}>
                            <div className="text-sm font-medium text-muted-foreground">{phase.label}</div>
                            <div className="text-xs text-muted-foreground mb-1">J{phase.min} - J{phase.max > 100 ? "+" : phase.max}</div>
                            <div className="text-2xl font-semibold">{phase.totalDeces}</div>
                            <div className="text-xs text-muted-foreground">{taux}% du total</div>
                          </div>
                        );
                      })}
                    </div>
                  </CardContent>
                </Card>
              )}
            </>
          )}

          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-xl flex items-center gap-2"><Skull className="h-5 w-5" /> Suivi de la mortalité</CardTitle>
              {!isReadOnly && <Button size="sm" className="gap-2" onClick={() => openDialog("mortalite")}><Plus className="w-4 h-4" /> Ajouter</Button>}
            </CardHeader>
            <CardContent>
              <div className="border rounded-md overflow-hidden">
                <Table>
                  <TableHeader>
                    <TableRow className="bg-muted/30">
                      <SortableHead icon={mortaliteSorted.sortIcon("date")} onSort={() => mortaliteSorted.toggleSort("date")}>Date</SortableHead>
                      <SortableHead className="text-right" icon={mortaliteSorted.sortIcon("ageJours")} onSort={() => mortaliteSorted.toggleSort("ageJours")}>Jour</SortableHead>
                      <SortableHead className="text-right" icon={mortaliteSorted.sortIcon("decesJour")} onSort={() => mortaliteSorted.toggleSort("decesJour")}>Décès</SortableHead>
                      <SortableHead className="text-right" icon={mortaliteSorted.sortIcon("decesCumules")} onSort={() => mortaliteSorted.toggleSort("decesCumules")}>Cumulés</SortableHead>
                      <SortableHead className="text-right" icon={mortaliteSorted.sortIcon("tauxMortalite")} onSort={() => mortaliteSorted.toggleSort("tauxMortalite")}>Taux %</SortableHead>
                      {!isReadOnly && <TableHead className="text-right w-24">Actions</TableHead>}
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {mortaliteSorted.sorted.length === 0 ? (
                      <TableRow><TableCell colSpan={6} className="text-center py-8 text-muted-foreground">Aucune donnée de mortalité</TableCell></TableRow>
                    ) : (
                      mortalitePaged.paginated.map((m) => (
                        <TableRow key={m.id as number} className={m.alerteRouge ? "bg-destructive/10" : ""}>
                          <TableCell>{m.date as string}</TableCell>
                          <TableCell className="text-right">J{m.ageJours as number}</TableCell>
                          <TableCell className="text-right font-medium">{m.decesJour as number}</TableCell>
                          <TableCell className="text-right">{m.decesCumules as number}</TableCell>
                          <TableCell className={`text-right font-medium ${(m.tauxMortalite as number) > 5 ? "text-destructive" : ""}`}>
                            {m.tauxMortalite as number}%
                            {Boolean(m.alerteRouge) && <span className="ml-1 text-xs text-destructive">ALERTE</span>}
                          </TableCell>
                          {!isReadOnly && (
                            <TableCell className="text-right">
                              <div className="flex justify-end gap-1">
                              <Button variant="ghost" size="icon" className="h-8 w-8" title="Modifier cette entrée" onClick={() => handleEditMortalite(m)}>
                                <Pencil className="h-3.5 w-3.5" />
                              </Button>
                              <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive" title="Supprimer cette entrée" onClick={async () => {
                                if (await confirmAction({
                                  title: "Supprimer cette entrée de mortalité ?",
                                  description: "Le décès enregistré pour cette journée sera retiré du registre. Cette action est irréversible.",
                                  confirmText: "Supprimer",
                                  destructive: true,
                                })) {
                                  try {
                                    await deleteMortalite.mutateAsync({ id: bandeId, mortaliteId: m.id as number });
                                    queryClient.invalidateQueries({ queryKey: getGetBandeMortaliteQueryKey(bandeId) });
                                    invalidateBandeData();
                                  } catch { /* BLOC A3 — toast global affiché par MutationCache */ }
                                }
                              }}><Trash2 className="h-4 w-4" /></Button>
                              </div>
                            </TableCell>
                          )}
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
                <DataPagination page={mortalitePaged.page} pageSize={mortalitePaged.pageSize} total={mortalitePaged.total} onPageChange={mortalitePaged.setPage} onPageSizeChange={mortalitePaged.setPageSize} className="border-t" />
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="pesees" className="space-y-6">
          {(peseesItems.length > 0 || refPoids.length > 0) && (
            <Card>
              <CardHeader><CardTitle className="text-base font-semibold">Courbe de croissance (vs référence COBB 500)</CardTitle></CardHeader>
              <CardContent>
                <Graphique resume={[resumeSerie("Poids moyen réel", peseesItems.map((p: any) => ({ x: `J${p.ageJours}`, y: p.poidsMoyenG })), (v) => `${v.toLocaleString("fr-FR")} g`), resumeSerie("Référence COBB 500", refPoids.map((r) => ({ x: `J${r.ageJours}`, y: r.poidsG })), (v) => `${v.toLocaleString("fr-FR")} g`)].join(" ")}>
                  <ResponsiveContainer width="100%" height={300}>
                    <LineChart data={(() => {
                      const allDays = new Set<number>();
                      peseesItems.forEach((p: any) => allDays.add(p.ageJours));
                      refPoids.forEach(r => allDays.add(r.ageJours));
                      const sortedDays = Array.from(allDays).sort((a, b) => a - b);
                      return sortedDays.map(day => {
                        const pesee = peseesItems.find((p: any) => p.ageJours === day) as any;
                        const ref = refPoids.find(r => r.ageJours === day);
                        return {
                          jour: `J${day}`,
                          poids: pesee ? pesee.poidsMoyenG : null,
                          reference: ref ? ref.poidsG : null,
                        };
                      });
                    })()}>
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis dataKey="jour" />
                      <YAxis unit="g" />
                      <Tooltip />
                      <Legend formatter={legendeLisible} />
                      <Line type="monotone" dataKey="poids" name="Poids réel (g)" legendType="plainline" stroke={VERT} strokeWidth={2} dot={{ r: 4 }} connectNulls />
                      <Line type="monotone" dataKey="reference" name="Référence COBB 500 (g)" legendType="plainline" stroke={NEUTRE} strokeDasharray="4 4" strokeWidth={2} dot={{ r: 3 }} connectNulls />
                    </LineChart>
                  </ResponsiveContainer>
                </Graphique>
              </CardContent>
            </Card>
          )}

          <div className="grid gap-6 lg:grid-cols-2">
            <Card>
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardTitle className="text-xl flex items-center gap-2"><Scale className="h-5 w-5" /> Pesées</CardTitle>
                {!isReadOnly && <Button size="sm" className="gap-2" onClick={() => openDialog("pesee")}><Plus className="w-4 h-4" /> Ajouter</Button>}
              </CardHeader>
              <CardContent>
                <div className="border rounded-md overflow-hidden">
                  <Table>
                    <TableHeader>
                      <TableRow className="bg-muted/30">
                        <SortableHead icon={peseesSorted.sortIcon("date")} onSort={() => peseesSorted.toggleSort("date")}>Date</SortableHead>
                        <SortableHead className="text-right" icon={peseesSorted.sortIcon("ageJours")} onSort={() => peseesSorted.toggleSort("ageJours")}>Jour</SortableHead>
                        <SortableHead className="text-right" icon={peseesSorted.sortIcon("poidsMoyenG")} onSort={() => peseesSorted.toggleSort("poidsMoyenG")}>Poids (g)</SortableHead>
                        <TableHead className="text-right">Min / Max</TableHead>
                        <SortableHead className="text-right" icon={peseesSorted.sortIcon("cv")} onSort={() => peseesSorted.toggleSort("cv")}>CV</SortableHead>
                        <TableHead className="text-right">Objectif</TableHead>
                        <SortableHead className="text-right" icon={peseesSorted.sortIcon("ecart")} onSort={() => peseesSorted.toggleSort("ecart")}>Écart</SortableHead>
                        {!isReadOnly && <TableHead className="text-right w-16"></TableHead>}
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {peseesSorted.sorted.length === 0 ? (
                        <TableRow><TableCell colSpan={isReadOnly ? 7 : 8} className="text-center py-8 text-muted-foreground">Aucune pesée enregistrée</TableCell></TableRow>
                      ) : (
                        peseesPaged.paginated.map((p) => {
                          const cv = p.cv as number | null;
                          const cvAlerte = cv != null && cv > 10;
                          return (
                          <TableRow key={p.id as number} className={p.alertePoids ? "bg-warning/10" : ""}>
                            <TableCell>{p.date as string}</TableCell>
                            <TableCell className="text-right">J{p.ageJours as number}</TableCell>
                            <TableCell className="text-right font-medium">{p.poidsMoyenG as number}g</TableCell>
                            <TableCell className="text-right text-xs text-muted-foreground">
                              {p.poidsMinG != null && p.poidsMaxG != null ? `${p.poidsMinG} / ${p.poidsMaxG}` : "-"}
                            </TableCell>
                            <TableCell className={`text-right font-medium text-xs ${cvAlerte ? "text-warning" : cv != null ? "text-success" : "text-muted-foreground"}`}>
                              {cv != null ? `${cv} %` : "-"}
                            </TableCell>
                            <TableCell className="text-right text-muted-foreground">{p.objectifPoidsG ? `${p.objectifPoidsG}g` : "-"}</TableCell>
                            <TableCell className={`text-right font-medium ${p.ecart && (p.ecart as number) < 0 ? "text-warning" : "text-success"}`}>
                              {p.ecart != null ? `${(p.ecart as number) > 0 ? "+" : ""}${p.ecart}g` : "-"}
                            </TableCell>
                            {!isReadOnly && (
                              <TableCell className="text-right">
                                <Button variant="ghost" size="icon" aria-label={`Supprimer la pesée de J${String(p.ageJours)}`} className="h-8 w-8 text-destructive" onClick={async () => {
                                  if (await confirmAction({
                                    title: "Supprimer cette pesée ?",
                                    description: "Cette mesure de poids sera retirée du suivi de croissance",
                                    confirmText: "Supprimer",
                                    destructive: true,
                                  })) {
                                    try {
                                      await deletePesee.mutateAsync({ id: bandeId, peseeId: p.id as number });
                                      queryClient.invalidateQueries({ queryKey: getGetBandePeseesQueryKey(bandeId) });
                                    } catch { /* BLOC A3 — toast global affiché par MutationCache */ }
                                  }
                                }}><Trash2 className="h-4 w-4" /></Button>
                              </TableCell>
                            )}
                          </TableRow>
                          );
                        })
                      )}
                    </TableBody>
                  </Table>
                </div>
                <DataPagination page={peseesPaged.page} pageSize={peseesPaged.pageSize} total={peseesPaged.total} onPageChange={peseesPaged.setPage} onPageSizeChange={peseesPaged.setPageSize} className="border-t" />
              </CardContent>
            </Card>

            <div className="space-y-6">
              <Card className="shadow-sm">
                <CardHeader className="flex flex-row items-center justify-between pb-2">
                  <CardTitle className="text-xl flex items-center gap-2"><Wheat className="h-5 w-5" /> Consommation aliment & IC</CardTitle>
                  {!isReadOnly && <Button size="sm" className="gap-2" onClick={() => openDialog("consommation")}><Plus className="w-4 h-4" /> Ajouter</Button>}
                </CardHeader>
                <CardContent className="space-y-4">
                  <SyncStockBanner />
                  <div className="grid grid-cols-3 gap-4 p-4 bg-muted/30 rounded-lg">
                    <div>
                      <span className="text-muted-foreground text-xs block">Total aliment</span>
                      <span className="font-semibold text-lg">{consResp.totalAlimentKg as number || 0} kg</span>
                    </div>
                    <div>
                      <span className="text-muted-foreground text-xs block">IC</span>
                      <span className={`font-semibold text-lg ${
                        consResp.icStatus === "bon" ? "text-success" : consResp.icStatus === "moyen" ? "text-warning" : consResp.icStatus === "mauvais" ? "text-destructive" : ""
                      }`}>
                        {consResp.ic ? (consResp.ic as number).toFixed(2) : "—"}
                      </span>
                      {(consResp as any).peseeAncienne && (
                        <span className="block text-xs text-warning mt-0.5">Dernière pesée à J{(consResp as any).ageDernierePesee} : pesez pour calculer l'IC</span>
                      )}
                    </div>
                    <div>
                      <span className="text-muted-foreground text-xs block">Statut IC</span>
                      <span className={`font-semibold text-sm px-2 py-0.5 rounded ${
                        consResp.icStatus === "bon" ? "bg-success/10 text-success" :
                        consResp.icStatus === "moyen" ? "bg-warning/10 text-warning" :
                        consResp.icStatus === "mauvais" ? "bg-destructive/10 text-destructive" : "text-muted-foreground"
                      }`}>
                        {consResp.icStatus === "bon" ? "Bon" : consResp.icStatus === "moyen" ? "Moyen" : consResp.icStatus === "mauvais" ? "Mauvais" : "—"}
                      </span>
                    </div>
                  </div>

                  {icParPhase.length > 0 && (
                    <div className="mb-4">
                      <h4 className="text-sm font-semibold mb-2">IC par phase</h4>
                      <div className="grid grid-cols-2 gap-2">
                        {icParPhase.map(phase => (
                          <div key={phase.label} className="p-3 rounded-lg border text-sm" style={{ borderLeftColor: phase.color, borderLeftWidth: 3 }}>
                            <div className="font-medium">{phase.label}</div>
                            <div className="text-muted-foreground text-xs">{phase.alimentKg.toFixed(1)} kg aliment</div>
                            <div className="font-semibold text-lg">
                              {phase.ic ? (
                                <span className={phase.ic <= 1.8 ? "text-success" : phase.ic <= 2.2 ? "text-warning" : "text-destructive"}>
                                  {phase.ic}
                                </span>
                              ) : "-"}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  <div className="border rounded-md overflow-hidden">
                    <Table>
                      <TableHeader>
                        <TableRow className="bg-muted/30">
                          <SortableHead icon={consommationSorted.sortIcon("date")} onSort={() => consommationSorted.toggleSort("date")}>Date</SortableHead>
                          <SortableHead className="text-right" icon={consommationSorted.sortIcon("quantiteKg")} onSort={() => consommationSorted.toggleSort("quantiteKg")}>Quantité (kg)</SortableHead>
                          {!isReadOnly && <TableHead className="text-right w-16"></TableHead>}
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {consommationSorted.sorted.length === 0 ? (
                          <TableRow><TableCell colSpan={3} className="text-center py-6 text-muted-foreground">Aucune consommation</TableCell></TableRow>
                        ) : (
                          consommationPaged.paginated.map((c) => (
                            <TableRow key={c.id as number}>
                              <TableCell>{c.date as string}</TableCell>
                              <TableCell className="text-right font-medium">{c.quantiteKg as number} kg</TableCell>
                              {!isReadOnly && (
                                <TableCell className="text-right">
                                  <Button variant="ghost" size="icon" aria-label={`Supprimer la consommation du ${formatDateCourte(c.date as string)}`} className="h-8 w-8 text-destructive" onClick={async () => {
                                    if (await confirmAction({
                                      title: "Supprimer cette consommation ?",
                                      description: "L'enregistrement de consommation d'aliment sera retiré du registre",
                                      confirmText: "Supprimer",
                                      destructive: true,
                                    })) {
                                      try {
                                        await deleteConsommation.mutateAsync({ id: bandeId, consId: c.id as number });
                                        queryClient.invalidateQueries({ queryKey: getGetBandeConsommationQueryKey(bandeId) });
                                      } catch { /* BLOC A3 — toast global affiché par MutationCache */ }
                                    }
                                  }}><Trash2 className="h-4 w-4" /></Button>
                                </TableCell>
                              )}
                            </TableRow>
                          ))
                        )}
                      </TableBody>
                    </Table>
                  </div>
                  <DataPagination page={consommationPaged.page} pageSize={consommationPaged.pageSize} total={consommationPaged.total} onPageChange={consommationPaged.setPage} onPageSizeChange={consommationPaged.setPageSize} className="border-t" />
                </CardContent>
              </Card>
            </div>
          </div>
        </TabsContent>

        <TabsContent value="vaccinations">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-xl flex items-center gap-2"><Syringe className="h-5 w-5" /> Calendrier de vaccination</CardTitle>
              {!isReadOnly && <Button size="sm" className="gap-2" onClick={() => openDialog("vaccin")}><Plus className="w-4 h-4" /> Ajouter vaccin</Button>}
            </CardHeader>
            <CardContent>
              <div className="border rounded-md overflow-hidden">
                <Table>
                  <TableHeader>
                    <TableRow className="bg-muted/30">
                      <SortableHead icon={vaccinationsSorted.sortIcon("jourPrevu")} onSort={() => vaccinationsSorted.toggleSort("jourPrevu")}>Jour</SortableHead>
                      <SortableHead icon={vaccinationsSorted.sortIcon("nom")} onSort={() => vaccinationsSorted.toggleSort("nom")}>Vaccin</SortableHead>
                      <SortableHead icon={vaccinationsSorted.sortIcon("datePrevue")} onSort={() => vaccinationsSorted.toggleSort("datePrevue")}>Date prévue</SortableHead>
                      <SortableHead icon={vaccinationsSorted.sortIcon("fait")} onSort={() => vaccinationsSorted.toggleSort("fait")}>Statut</SortableHead>
                      <SortableHead icon={vaccinationsSorted.sortIcon("dateFait")} onSort={() => vaccinationsSorted.toggleSort("dateFait")}>Date fait</SortableHead>
                      {!isReadOnly && <TableHead className="text-right w-24">Actions</TableHead>}
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {vaccinationsSorted.sorted.length === 0 ? (
                      <TableRow><TableCell colSpan={6} className="text-center py-8 text-muted-foreground">Aucune vaccination programmée</TableCell></TableRow>
                    ) : (
                      vaccinationsPaged.paginated.map((v) => (
                        <TableRow key={v.id as number} className={v.enRetard && v.fait !== "oui" ? "bg-destructive/10" : v.fait === "oui" ? "bg-success/10" : ""}>
                          <TableCell className="font-medium">J{v.jourPrevu as number}</TableCell>
                          <TableCell>
                            <div>
                              <span className="font-medium">{v.nom as string}</span>
                              {Boolean(v.description) && <span className="block text-xs text-muted-foreground">{v.description as string}</span>}
                            </div>
                          </TableCell>
                          <TableCell>{v.datePrevue as string}</TableCell>
                          <TableCell>
                            {v.fait === "oui" ? (
                              <span className="inline-flex items-center gap-1 text-xs font-medium px-2 py-0.5 rounded bg-success/10 text-success"><Check className="h-3 w-3" /> Fait</span>
                            ) : v.enRetard ? (
                              <span className="text-xs font-semibold text-destructive bg-destructive/10 px-2 py-0.5 rounded">EN RETARD</span>
                            ) : (
                              <span className="text-xs text-muted-foreground bg-muted px-2 py-0.5 rounded">En attente</span>
                            )}
                          </TableCell>
                          <TableCell>{v.dateFait ? (v.dateFait as string) : "-"}</TableCell>
                          {!isReadOnly && (
                            <TableCell className="text-right">
                              {v.fait !== "oui" && (
                                <Button variant="outline" size="sm" className="gap-1 text-xs" onClick={() => handleMarkVaccinDone(v.id as number)}>
                                  <Check className="h-3 w-3" /> Fait
                                </Button>
                              )}
                            </TableCell>
                          )}
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
                <DataPagination page={vaccinationsPaged.page} pageSize={vaccinationsPaged.pageSize} total={vaccinationsPaged.total} onPageChange={vaccinationsPaged.setPage} onPageSizeChange={vaccinationsPaged.setPageSize} className="border-t" />
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="eau" className="space-y-6">
          {eauItems.length > 0 && (
            <Card>
              <CardHeader><CardTitle className="text-base font-semibold">Courbe de consommation d'eau</CardTitle></CardHeader>
              <CardContent>
                <Graphique resume={resumeSerie("Eau consommée par jour", eauItems.map((e: any) => ({ x: `J${e.ageJours}`, y: e.quantiteLitres })), (v) => `${v.toLocaleString("fr-FR")} litres`)}>
                  <ResponsiveContainer width="100%" height={250}>
                    <ComposedChart data={eauItems.map((e: any) => ({ jour: `J${e.ageJours}`, litres: e.quantiteLitres }))}>
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis dataKey="jour" />
                      <YAxis unit="L" />
                      <Tooltip />
                      <Legend formatter={legendeLisible} />
                      <Area type="monotone" dataKey="litres" name="Eau (L)" fill={VERT} fillOpacity={0.12} stroke={VERT} strokeWidth={2} />
                    </ComposedChart>
                  </ResponsiveContainer>
                </Graphique>
              </CardContent>
            </Card>
          )}

          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-xl flex items-center gap-2"><Droplets className="h-5 w-5" /> Consommation d'eau</CardTitle>
              {!isReadOnly && <Button size="sm" className="gap-2" onClick={() => openDialog("eau")}><Plus className="w-4 h-4" /> Ajouter</Button>}
            </CardHeader>
            <CardContent>
              {eauItems.length > 0 && (
                <div className="grid grid-cols-2 gap-4 p-4 bg-muted/30 rounded-lg mb-4">
                  <div>
                    <span className="text-muted-foreground text-xs block">Total eau</span>
                    <span className="font-semibold text-lg">{eauItems.reduce((s: number, e: any) => s + e.quantiteLitres, 0).toFixed(1)} L</span>
                  </div>
                  <div>
                    <span className="text-muted-foreground text-xs block">Moy / jour</span>
                    <span className="font-semibold text-lg">
                      {(eauItems.reduce((s: number, e: any) => s + e.quantiteLitres, 0) / eauItems.length).toFixed(1)} L
                    </span>
                  </div>
                </div>
              )}
              <div className="border rounded-md overflow-hidden">
                <Table>
                  <TableHeader>
                    <TableRow className="bg-muted/30">
                      <SortableHead icon={eauSorted.sortIcon("date")} onSort={() => eauSorted.toggleSort("date")}>Date</SortableHead>
                      <SortableHead className="text-right" icon={eauSorted.sortIcon("ageJours")} onSort={() => eauSorted.toggleSort("ageJours")}>Jour</SortableHead>
                      <SortableHead className="text-right" icon={eauSorted.sortIcon("quantiteLitres")} onSort={() => eauSorted.toggleSort("quantiteLitres")}>Litres</SortableHead>
                      {!isReadOnly && <TableHead className="text-right w-16"></TableHead>}
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {eauSorted.sorted.length === 0 ? (
                      <TableRow><TableCell colSpan={4} className="text-center py-8 text-muted-foreground">Aucune donnée de consommation d'eau</TableCell></TableRow>
                    ) : (
                      eauPaged.paginated.map((e: any) => (
                        <TableRow key={e.id}>
                          <TableCell>{e.date}</TableCell>
                          <TableCell className="text-right">J{e.ageJours}</TableCell>
                          <TableCell className="text-right font-medium">{e.quantiteLitres} L</TableCell>
                          {!isReadOnly && (
                            <TableCell className="text-right">
                              <Button variant="ghost" size="icon" aria-label={`Supprimer la consommation d'eau de J${String(e.ageJours)}`} className="h-8 w-8 text-destructive" onClick={async () => {
                                if (await confirmAction({
                                  title: "Supprimer cet enregistrement d'eau ?",
                                  description: "Cette consommation d'eau sera retirée du registre",
                                  confirmText: "Supprimer",
                                  destructive: true,
                                })) {
                                  try { await deleteEau.mutateAsync(e.id); } catch { /* BLOC A3 — toast global affiché par MutationCache */ }
                                }
                              }}><Trash2 className="h-4 w-4" /></Button>
                            </TableCell>
                          )}
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
                <DataPagination page={eauPaged.page} pageSize={eauPaged.pageSize} total={eauPaged.total} onPageChange={eauPaged.setPage} onPageSizeChange={eauPaged.setPageSize} className="border-t" />
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="traitements">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-xl flex items-center gap-2"><Pill className="h-5 w-5" /> Journal des traitements</CardTitle>
              {!isReadOnly && <Button size="sm" className="gap-2" onClick={() => openDialog("traitement")}><Plus className="w-4 h-4" /> Ajouter</Button>}
            </CardHeader>
            <CardContent>
              <div className="border rounded-md overflow-hidden">
                <Table>
                  <TableHeader>
                    <TableRow className="bg-muted/30">
                      <SortableHead icon={traitementsSorted.sortIcon("date")} onSort={() => traitementsSorted.toggleSort("date")}>Date</SortableHead>
                      <SortableHead className="text-right" icon={traitementsSorted.sortIcon("ageJours")} onSort={() => traitementsSorted.toggleSort("ageJours")}>Jour</SortableHead>
                      <SortableHead icon={traitementsSorted.sortIcon("produit")} onSort={() => traitementsSorted.toggleSort("produit")}>Produit</SortableHead>
                      <SortableHead icon={traitementsSorted.sortIcon("type")} onSort={() => traitementsSorted.toggleSort("type")}>Type</SortableHead>
                      <TableHead>Dosage</TableHead><TableHead>Observations</TableHead>
                      {!isReadOnly && <TableHead className="text-right w-16"></TableHead>}
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {traitementsSorted.sorted.length === 0 ? (
                      <TableRow><TableCell colSpan={7} className="text-center py-8 text-muted-foreground">Aucun traitement enregistré</TableCell></TableRow>
                    ) : (
                      traitementsPaged.paginated.map((t: any) => (
                        <TableRow key={t.id}>
                          <TableCell>{t.date}</TableCell>
                          <TableCell className="text-right">J{t.ageJours}</TableCell>
                          <TableCell className="font-medium">{t.produit}</TableCell>
                          <TableCell>
                            <span className={`text-xs px-2 py-0.5 rounded ${
                              t.type === "vaccin" ? "bg-muted text-foreground" :
                              t.type === "preventif" ? "bg-success/10 text-success" :
                              t.type === "complement" ? "bg-muted text-foreground" :
                              "bg-warning/10 text-warning"
                            }`}>{t.type}</span>
                          </TableCell>
                          <TableCell className="text-muted-foreground">{t.dosage || "-"}</TableCell>
                          <TableCell className="text-muted-foreground text-sm max-w-[200px] truncate">{t.observations || "-"}</TableCell>
                          {!isReadOnly && (
                            <TableCell className="text-right">
                              <Button variant="ghost" size="icon" aria-label={`Supprimer le traitement ${String(t.produit)} (J${String(t.ageJours)})`} className="h-8 w-8 text-destructive" onClick={async () => {
                                if (await confirmAction({
                                  title: "Supprimer ce traitement ?",
                                  description: "Le traitement enregistré sera retiré du registre",
                                  confirmText: "Supprimer",
                                  destructive: true,
                                })) {
                                  try { await deleteTraitement.mutateAsync(t.id); } catch { /* BLOC A3 — toast global affiché par MutationCache */ }
                                }
                              }}><Trash2 className="h-4 w-4" /></Button>
                            </TableCell>
                          )}
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
                <DataPagination page={traitementsPaged.page} pageSize={traitementsPaged.pageSize} total={traitementsPaged.total} onPageChange={traitementsPaged.setPage} onPageSizeChange={traitementsPaged.setPageSize} className="border-t" />
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="journal">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-xl flex items-center gap-2"><BookOpen className="h-5 w-5" /> Journal d'observations</CardTitle>
              {!isReadOnly && <Button size="sm" className="gap-2" onClick={() => openDialog("observation")}><Plus className="w-4 h-4" /> Ajouter</Button>}
            </CardHeader>
            <CardContent>
              {observationsSorted.sorted.length === 0 ? (
                <p className="text-center py-8 text-muted-foreground">Aucune observation enregistrée</p>
              ) : (
                <div className="space-y-3">
                  <div className="flex items-center justify-end text-xs text-muted-foreground gap-2 mb-1">
                    <span>Trier :</span>
                    <button type="button" className="hover:text-foreground transition-colors" onClick={() => observationsSorted.toggleSort("date")}>
                      Date {observationsSorted.sortIcon("date")}
                    </button>
                    <span>·</span>
                    <button type="button" className="hover:text-foreground transition-colors" onClick={() => observationsSorted.toggleSort("ageJours")}>
                      Jour {observationsSorted.sortIcon("ageJours")}
                    </button>
                  </div>
                  {observationsSorted.sorted.map((o: any) => (
                    <div key={o.id} className="p-4 border rounded-lg flex justify-between items-start gap-4">
                      <div className="flex-1">
                        <div className="flex items-center gap-2 mb-1">
                          <span className="jour">J{o.ageJours}</span>
                          <span className="text-xs text-muted-foreground">{o.date}</span>
                        </div>
                        <p className="text-sm">{o.contenu}</p>
                      </div>
                      {!isReadOnly && (
                        <Button variant="ghost" size="icon" aria-label={`Supprimer l'observation de J${String(o.ageJours)}`} className="h-8 w-8 text-destructive shrink-0" onClick={async () => {
                          if (await confirmAction({
                            title: "Supprimer cette observation ?",
                            description: "L'observation sera retirée du registre",
                            confirmText: "Supprimer",
                            destructive: true,
                          })) {
                            try { await deleteObservation.mutateAsync(o.id); } catch { /* BLOC A3 — toast global affiché par MutationCache */ }
                          }
                        }}><Trash2 className="h-4 w-4" /></Button>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="charges">
          <BandeChargesFixesPanel bandeId={bandeId} isReadOnly={isReadOnly} chargesFixes={chargesFixes} detail={detail} />
        </TabsContent>
      </Tabs>
    </div>
  );
}
