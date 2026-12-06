import { useEffect, useRef, useState } from "react";
import {
  Save,
  Upload,
  X,
  Download,
  DatabaseBackup,
  RotateCcw,
  Sparkles,
  Trash2,
  Store,
} from "lucide-react";
import type {
  AppSettingsDTO,
  DateFormatOption,
  LanguageOption,
  ThemeOption,
} from "@shared/types";
import { apiRequest, downloadFileFromApi } from "@/lib/api";
import { useTranslation } from "@/i18n";
import { useSettings } from "@/hooks/useSettings";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { toast } from "sonner";

export function SettingsPage() {
  const { t } = useTranslation();
  const { settings, applySettingsUpdate, refreshSettings } = useSettings();

  const [restaurantName, setRestaurantName] = useState(settings.restaurantName);
  const [address, setAddress] = useState(settings.address);
  const [contactNumber, setContactNumber] = useState(settings.contactNumber);
  const [currencyCode, setCurrencyCode] = useState(settings.currencyCode);
  const [currencySymbol, setCurrencySymbol] = useState(settings.currencySymbol);
  const [dateFormat, setDateFormat] = useState<DateFormatOption>(
    settings.dateFormat
  );
  const [theme, setTheme] = useState<ThemeOption>(settings.theme);
  const [language, setLanguage] = useState<LanguageOption>(settings.language);

  const [logoFile, setLogoFile] = useState<File | null>(null);
  const [logoPreview, setLogoPreview] = useState<string | null>(
    settings.logoUrl
  );
  const [removeLogo, setRemoveLogo] = useState(false);
  const [saving, setSaving] = useState(false);

  // Demo data management
  const [clearDemoScope, setClearDemoScope] = useState<
    "transactions_only" | "all" | null
  >(null);
  const [clearingDemo, setClearingDemo] = useState(false);
  const [loadingDemo, setLoadingDemo] = useState(false);

  // Backup / Restore
  const [backupFile, setBackupFile] = useState<File | null>(null);
  const [restoreConfirmOpen, setRestoreConfirmOpen] = useState(false);
  const [restoring, setRestoring] = useState(false);
  const backupInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setRestaurantName(settings.restaurantName);
    setAddress(settings.address);
    setContactNumber(settings.contactNumber);
    setCurrencyCode(settings.currencyCode);
    setCurrencySymbol(settings.currencySymbol);
    setDateFormat(settings.dateFormat);
    setTheme(settings.theme);
    setLanguage(settings.language);
    if (!logoFile && !removeLogo) {
      setLogoPreview(settings.logoUrl);
    }
  }, [settings, logoFile, removeLogo]);

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!restaurantName.trim()) return;

    setSaving(true);
    try {
      const formData = new FormData();
      formData.append("restaurantName", restaurantName.trim());
      formData.append("address", address.trim());
      formData.append("contactNumber", contactNumber.trim());
      formData.append("currencyCode", currencyCode.trim() || "BDT");
      formData.append("currencySymbol", currencySymbol.trim() || "৳");
      formData.append("dateFormat", dateFormat);
      formData.append("theme", theme);
      formData.append("language", language);

      if (logoFile) {
        formData.append("logo", logoFile);
      } else if (removeLogo) {
        formData.append("removeLogo", "true");
      }

      const updated = await apiRequest<AppSettingsDTO>("/api/settings", {
        method: "PUT",
        body: formData,
      });

      setLogoFile(null);
      setRemoveLogo(false);
      applySettingsUpdate(updated);
      toast.success(t("settings.savedSuccess"));
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t("common.unexpectedError"));
    } finally {
      setSaving(false);
    }
  };

  const handleClearDemo = async () => {
    if (!clearDemoScope) return;
    setClearingDemo(true);
    try {
      const res = await apiRequest<{
        cleared: boolean;
        settings: AppSettingsDTO;
      }>("/api/settings/demo/clear", {
        method: "POST",
        body: JSON.stringify({ scope: clearDemoScope }),
      });
      applySettingsUpdate(res.settings);
      setClearDemoScope(null);
      toast.success(t("settings.demoClearedSuccess"));
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t("common.unexpectedError"));
    } finally {
      setClearingDemo(false);
    }
  };

  const handleLoadDemo = async () => {
    setLoadingDemo(true);
    try {
      const res = await apiRequest<{
        loaded: boolean;
        settings: AppSettingsDTO;
      }>("/api/settings/demo/load", { method: "POST" });
      applySettingsUpdate(res.settings);
      toast.success(t("settings.demoLoadedSuccess"));
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t("common.unexpectedError"));
    } finally {
      setLoadingDemo(false);
    }
  };

  const handleDownloadBackup = async () => {
    try {
      await downloadFileFromApi(
        "/api/settings/backup",
        "sardar-hotel-backup.db"
      );
      toast.success(t("settings.backupDownloaded"));
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t("common.unexpectedError"));
    }
  };

  const handleRestoreDatabase = async () => {
    if (!backupFile) return;
    setRestoring(true);
    try {
      const formData = new FormData();
      formData.append("backup", backupFile);
      const res = await apiRequest<{
        restored: boolean;
        settings: AppSettingsDTO;
      }>("/api/settings/restore", {
        method: "POST",
        body: formData,
      });
      applySettingsUpdate(res.settings);
      await refreshSettings();
      setBackupFile(null);
      if (backupInputRef.current) backupInputRef.current.value = "";
      setRestoreConfirmOpen(false);
      toast.success(t("settings.restoreSuccess"));
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t("common.unexpectedError"));
    } finally {
      setRestoring(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-[22px] sm:text-[26px] font-bold tracking-tight leading-snug">
          {t("settings.title")}
        </h2>
        <p className="text-sm sm:text-base text-muted-foreground">
          {t("settings.subtitle")}
        </p>
      </div>

      <form onSubmit={handleSaveSettings} className="space-y-6">
        <div className="grid gap-6 lg:grid-cols-2">
          {/* Business Profile */}
          <Card>
            <CardHeader>
              <CardTitle>{t("settings.businessProfileTitle")}</CardTitle>
              <CardDescription>
                {t("settings.businessProfileDesc")}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="set-name">
                  {t("settings.fields.restaurantName")}
                </Label>
                <Input
                  id="set-name"
                  value={restaurantName}
                  onChange={(e) => setRestaurantName(e.target.value)}
                  required
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="set-addr">{t("settings.fields.address")}</Label>
                <Input
                  id="set-addr"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="set-phone">
                  {t("settings.fields.contactNumber")}
                </Label>
                <Input
                  id="set-phone"
                  value={contactNumber}
                  onChange={(e) => setContactNumber(e.target.value)}
                />
              </div>

              {/* Logo Upload */}
              <div className="space-y-2">
                <Label>{t("settings.fields.logo")}</Label>
                <div className="flex flex-wrap items-center gap-3">
                  {logoPreview ? (
                    <div className="relative">
                      <img
                        src={logoPreview}
                        alt="Logo"
                        className="h-14 w-14 rounded-lg object-cover border bg-background"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          setLogoFile(null);
                          setLogoPreview(null);
                          setRemoveLogo(true);
                        }}
                        className="absolute -right-2 -top-2 rounded-full bg-destructive p-1 text-destructive-foreground shadow"
                        title={t("settings.fields.removeLogo")}
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </div>
                  ) : (
                    <div className="flex h-14 w-14 items-center justify-center rounded-lg border bg-muted text-muted-foreground">
                      <Store className="h-6 w-6" />
                    </div>
                  )}

                  <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-dashed px-4 min-h-[44px] text-sm font-medium hover:bg-muted/50">
                    <Upload className="h-4 w-4 text-primary" />
                    <span>{t("settings.fields.uploadLogo")}</span>
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/jpg,image/webp,image/svg+xml"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (!file) return;
                        setLogoFile(file);
                        setRemoveLogo(false);
                        setLogoPreview(URL.createObjectURL(file));
                      }}
                      className="hidden"
                    />
                  </label>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Preferences */}
          <Card>
            <CardHeader>
              <CardTitle>{t("settings.preferencesTitle")}</CardTitle>
              <CardDescription>{t("settings.preferencesDesc")}</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label>{t("settings.fields.defaultCurrency")}</Label>
                  <Input
                    value={`${currencyCode} (${currencySymbol})`}
                    onChange={(e) => {
                      const val = e.target.value;
                      if (val.includes("BDT")) {
                        setCurrencyCode("BDT");
                        setCurrencySymbol("৳");
                      }
                    }}
                    readOnly
                    className="bg-muted/50"
                  />
                </div>

                <div className="space-y-1.5">
                  <Label>{t("settings.fields.dateFormat")}</Label>
                  <Select
                    value={dateFormat}
                    onValueChange={(v) => setDateFormat(v as DateFormatOption)}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="DD/MM/YYYY">DD/MM/YYYY</SelectItem>
                      <SelectItem value="YYYY-MM-DD">YYYY-MM-DD</SelectItem>
                      <SelectItem value="MMM DD, YYYY">MMM DD, YYYY</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1.5">
                  <Label>{t("settings.fields.themePreference")}</Label>
                  <Select
                    value={theme}
                    onValueChange={(v) => setTheme(v as ThemeOption)}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="light">
                        {t("topbar.themeLight")}
                      </SelectItem>
                      <SelectItem value="dark">
                        {t("topbar.themeDark")}
                      </SelectItem>
                      <SelectItem value="system">
                        {t("topbar.themeSystem")}
                      </SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1.5">
                  <Label>{t("settings.fields.languagePreference")}</Label>
                  <Select
                    value={language}
                    onValueChange={(v) => setLanguage(v as LanguageOption)}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="en">{t("topbar.english")}</SelectItem>
                      <SelectItem value="bn">{t("topbar.bangla")}</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="pt-2">
                <Button type="submit" size="lg" disabled={saving} className="w-full sm:w-auto">
                  <Save className="h-5 w-5" />
                  {saving ? t("common.saving") : t("settings.saveSettings")}
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      </form>

      {/* Demo Data & Database Backup/Restore */}
      <div className="grid gap-6 lg:grid-cols-2">
        {/* Demo Data Management */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Sparkles className="h-5 w-5 text-amber-500" />
              {t("settings.demoSectionTitle")}
            </CardTitle>
            <CardDescription>{t("settings.demoSectionDesc")}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="rounded-xl border bg-muted/40 p-3.5 text-sm">
              {settings.hasDemoData && settings.demoCounts ? (
                <p>
                  {t("settings.demoActiveCount", {
                    foodItems: settings.demoCounts.foodItems,
                    dailyEntries: settings.demoCounts.dailyEntries,
                    expenses: settings.demoCounts.expenses,
                  })}
                </p>
              ) : (
                <p className="text-muted-foreground">
                  {t("settings.noDemoRecords")}
                </p>
              )}
            </div>

            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                variant="outline"
                disabled={!settings.hasDemoData}
                onClick={() => setClearDemoScope("transactions_only")}
              >
                <Trash2 className="h-4 w-4" />
                {t("settings.clearDemoTransactions")}
              </Button>
              <Button
                type="button"
                variant="destructive"
                disabled={!settings.hasDemoData}
                onClick={() => setClearDemoScope("all")}
              >
                <Trash2 className="h-4 w-4" />
                {t("settings.clearAllDemo")}
              </Button>
              <Button
                type="button"
                variant="secondary"
                disabled={loadingDemo}
                onClick={handleLoadDemo}
              >
                <RotateCcw className="h-4 w-4" />
                {t("settings.loadDemoData")}
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* SQLite Backup & Restore */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <DatabaseBackup className="h-5 w-5 text-primary" />
              {t("settings.backupSectionTitle")}
            </CardTitle>
            <CardDescription>{t("settings.backupSectionDesc")}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            <div>
              <Button type="button" onClick={handleDownloadBackup}>
                <Download className="h-4 w-4" />
                {t("settings.downloadBackup")}
              </Button>
            </div>

            <div className="space-y-2 border-t pt-4">
              <Label>{t("settings.restoreBackupLabel")}</Label>
              <div className="flex flex-wrap items-center gap-2">
                <Input
                  ref={backupInputRef}
                  type="file"
                  accept=".db,.sqlite"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) setBackupFile(f);
                  }}
                  className="max-w-xs"
                />
                <Button
                  type="button"
                  variant="outline"
                  disabled={!backupFile}
                  onClick={() => setRestoreConfirmOpen(true)}
                >
                  <Upload className="h-4 w-4" />
                  {t("settings.restoreBackupBtn")}
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Clear Demo Confirmation */}
      <ConfirmDialog
        open={Boolean(clearDemoScope)}
        onOpenChange={(open) => {
          if (!open) setClearDemoScope(null);
        }}
        title={t("settings.clearDemoConfirmTitle")}
        description={t("settings.clearDemoConfirmDesc")}
        confirmLabel={t("common.confirm")}
        loading={clearingDemo}
        onConfirm={handleClearDemo}
      />

      {/* Restore Confirmation */}
      <ConfirmDialog
        open={restoreConfirmOpen}
        onOpenChange={setRestoreConfirmOpen}
        title={t("settings.restoreConfirmTitle")}
        description={t("settings.restoreConfirmDesc", {
          filename: backupFile?.name ?? "",
        })}
        confirmLabel={t("common.confirm")}
        loading={restoring}
        onConfirm={handleRestoreDatabase}
      />
    </div>
  );
}
