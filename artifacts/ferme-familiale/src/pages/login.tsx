import { useState, useEffect } from "react";
import { useLocation } from "wouter";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { UserPlus, Lock, User, ArrowRight } from "lucide-react";
import { useLogin } from "@workspace/api-client-react";
import { useSession } from "@/lib/session";
import { getGetMeQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";

import logoMbiedou from "@assets/logos/v7_medallion_hen_chicks.png";
import { Button } from "@/components/ui/button";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";

const loginSchema = z.object({
  username: z.string().min(1, "Le nom d'utilisateur est requis"),
  password: z.string().min(1, "Le mot de passe est requis"),
});

const registerSchema = z.object({
  nom: z.string().min(2, "Le nom complet est requis"),
  username: z.string().min(3, "Minimum 3 caracteres"),
  password: z.string().min(6, "Minimum 6 caracteres"),
  passwordConfirm: z.string().min(1, "Confirmez le mot de passe"),
}).refine((data) => data.password === data.passwordConfirm, {
  message: "Les mots de passe ne correspondent pas",
  path: ["passwordConfirm"],
});

export default function Login() {
  const [, setLocation] = useLocation();
  const { user, enCours: isUserLoading } = useSession();
  const loginMutation = useLogin();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [isRegistering, setIsRegistering] = useState(false);

  useEffect(() => {
    if (user) {
      setLocation("/dashboard");
    }
  }, [user, setLocation]);

  const form = useForm<z.infer<typeof loginSchema>>({
    resolver: zodResolver(loginSchema),
    defaultValues: { username: "", password: "" },
  });

  const registerForm = useForm<z.infer<typeof registerSchema>>({
    resolver: zodResolver(registerSchema),
    defaultValues: { nom: "", username: "", password: "", passwordConfirm: "" },
  });

  async function onSubmit(values: z.infer<typeof loginSchema>) {
    try {
      const reponse = await loginMutation.mutateAsync({ data: values });
      // L'utilisateur est mis en cache tout de suite : la garde du tableau de
      // bord le voit sans attendre une nouvelle vérification.
      queryClient.setQueryData(getGetMeQueryKey(), reponse.user);
      toast({ title: "Connexion réussie" });
      setLocation("/dashboard");
    } catch {
      toast({ title: "Erreur de connexion", description: "Verifiez vos identifiants", variant: "destructive" });
    }
  }

  async function onRegister(values: z.infer<typeof registerSchema>) {
    try {
      const baseUrl = import.meta.env.VITE_API_BASE_URL || `${window.location.origin}/api`;
      const res = await fetch(`${baseUrl}/auth/register`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ nom: values.nom, username: values.username, password: values.password }),
        credentials: "include",
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Erreur");
      toast({ title: "Compte cree", description: "Vous pouvez maintenant vous connecter" });
      setIsRegistering(false);
      form.reset({ username: values.username, password: "" });
      registerForm.reset();
    } catch (e: any) {
      toast({ title: "Erreur", description: e.message || "Impossible de créer le compte", variant: "destructive" });
    }
  }

  if (isUserLoading || user) {
    return <div className="min-h-screen flex items-center justify-center bg-background text-primary">Chargement…</div>;
  }

  return (
    <div className="min-h-screen flex">
      <div className="hidden lg:flex lg:w-1/2 xl:w-[55%] relative overflow-hidden">
        <img
          src={`${import.meta.env.BASE_URL}images/farm-hero.jpg`}
          alt="Ferme avicole"
          className="absolute inset-0 w-full h-full object-cover"
        />
        <div className="absolute inset-x-0 bottom-0 h-2/3 bg-gradient-to-t from-black/70 to-black/0" />
        <div className="relative z-10 flex flex-col justify-end p-12 text-white">
          <div className="max-w-md">
            <img
              src={logoMbiedou}
              alt="Logo Ferme Mbiedou"
              className="w-16 h-16 rounded-full object-cover mb-6"
            />
            <h1 className="text-4xl font-semibold tracking-tight leading-tight mb-3">
              Ferme Mbiedou
            </h1>
            <p className="text-base text-white/80 leading-relaxed">
              Les bandes de poulets, la caisse, les apports et les chantiers de la ferme, tenus au jour le jour.
            </p>
          </div>
        </div>
      </div>

      <div className="flex-1 flex flex-col items-center justify-center p-6 sm:p-8 bg-background">
        <div className="w-full max-w-[420px]">
          <div className="lg:hidden mb-10 text-center">
            <img
              src={logoMbiedou}
              alt="Logo Ferme Mbiedou"
              className="w-16 h-16 mx-auto mb-3 rounded-full object-cover"
            />
            <h1 className="text-2xl font-semibold text-foreground">Ferme Mbiedou</h1>
            <p className="text-muted-foreground mt-1">Gestion avicole</p>
          </div>

          {!isRegistering ? (
            <div className="space-y-6">
              <div>
                <h2 className="text-2xl font-semibold text-foreground">Connexion</h2>
                <p className="text-muted-foreground mt-1">Espace de gestion de la ferme</p>
              </div>
              <Form {...form}>
                <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-5">
                  <FormField control={form.control} name="username" render={({ field }) => (
                    <FormItem>
                      <FormLabel className="text-sm font-medium" required>Nom d'utilisateur</FormLabel>
                      <FormControl>
                        <div className="relative">
                          <User className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                          <Input className="pl-10 h-11 bg-white border-border/80" {...field} />
                        </div>
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )} />
                  <FormField control={form.control} name="password" render={({ field }) => (
                    <FormItem>
                      <FormLabel className="text-sm font-medium" required>Mot de passe</FormLabel>
                      <FormControl>
                        <div className="relative">
                          <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                          <Input type="password" className="pl-10 h-11 bg-white border-border/80" {...field} />
                        </div>
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )} />
                  <Button type="submit" className="w-full h-11 text-base font-medium gap-2" disabled={loginMutation.isPending}>
                    {loginMutation.isPending ? "Connexion en cours…" : (
                      <>Se connecter <ArrowRight className="h-4 w-4" /></>
                    )}
                  </Button>
                </form>
              </Form>
              <p className="text-center text-xs text-muted-foreground mt-2">
                La création de compte est réservée à l'administrateur. Contactez-le pour obtenir vos identifiants.
              </p>
            </div>
          ) : (
            <div className="space-y-6">
              <div>
                <h2 className="text-2xl font-semibold text-foreground">Créer un compte</h2>
                <p className="text-muted-foreground mt-1">Votre compte sera en lecture seule par defaut</p>
              </div>
              <Form {...registerForm}>
                <form onSubmit={registerForm.handleSubmit(onRegister)} className="space-y-4">
                  <FormField control={registerForm.control} name="nom" render={({ field }) => (
                    <FormItem>
                      <FormLabel className="text-sm font-medium" required>Nom complet</FormLabel>
                      <FormControl><Input placeholder="Ex: Jean Mbiedou" className="h-11 bg-white border-border/80" {...field} /></FormControl>
                      <FormMessage />
                    </FormItem>
                  )} />
                  <FormField control={registerForm.control} name="username" render={({ field }) => (
                    <FormItem>
                      <FormLabel className="text-sm font-medium" required>Nom d'utilisateur</FormLabel>
                      <FormControl><Input placeholder="Ex: jean" className="h-11 bg-white border-border/80" {...field} /></FormControl>
                      <FormMessage />
                    </FormItem>
                  )} />
                  <FormField control={registerForm.control} name="password" render={({ field }) => (
                    <FormItem>
                      <FormLabel className="text-sm font-medium" required>Mot de passe</FormLabel>
                      <FormControl><Input type="password" placeholder="Minimum 6 caracteres" className="h-11 bg-white border-border/80" {...field} /></FormControl>
                      <FormMessage />
                    </FormItem>
                  )} />
                  <FormField control={registerForm.control} name="passwordConfirm" render={({ field }) => (
                    <FormItem>
                      <FormLabel className="text-sm font-medium" required>Confirmer le mot de passe</FormLabel>
                      <FormControl><Input type="password" placeholder="Retapez le mot de passe" className="h-11 bg-white border-border/80" {...field} /></FormControl>
                      <FormMessage />
                    </FormItem>
                  )} />
                  <Button type="submit" className="w-full h-11 text-base font-semibold">
                    Créer mon compte
                  </Button>
                </form>
              </Form>
              <button type="button" onClick={() => setIsRegistering(false)} className="w-full text-center text-sm text-muted-foreground hover:text-foreground transition-colors">
                Deja un compte ? Se connecter
              </button>
            </div>
          )}

          <p className="text-center text-xs text-muted-foreground/60 mt-8">
            Ferme Mbiedou &mdash; Gestion avicole familiale
          </p>
        </div>
      </div>
    </div>
  );
}
