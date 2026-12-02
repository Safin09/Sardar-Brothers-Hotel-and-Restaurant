import { useCallback, useEffect, useRef, useState } from "react";
import {
  BookOpen,
  Upload,
  FileText,
  Image as ImageIcon,
  Trash2,
  Download,
  ExternalLink,
  Maximize2,
  RefreshCw,
  Info,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import type { RestaurantMenuDTO } from "@shared/types";
import { apiRequest, downloadFileFromApi } from "@/lib/api";
import { formatBytes, formatDisplayDate } from "@/lib/format";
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
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { EmptyState } from "@/components/EmptyState";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

const ACCEPTED_TYPES = new Set([
  "application/pdf",
  "image/jpeg",
  "image/jpg",
  "image/png",
]);

export function MenuManagementPage() {
  const { t, language } = useTranslation();
  const { settings } = useSettings();

  const [menu, setMenu] = useState<RestaurantMenuDTO | null>(null);
  const [loading, setLoading] = useState(true);

  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [title, setTitle] = useState("Restaurant Menu");
  const [notes, setNotes] = useState("");
  const [dragActive, setDragActive] = useState(false);
  const [uploading, setUploading] = useState(false);

  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [fullscreenOpen, setFullscreenOpen] = useState(false);
  const [imageZoom, setImageZoom] = useState(1);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const fetchMenu = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiRequest<{ menu: RestaurantMenuDTO | null }>(
        "/api/menu"
      );
      setMenu(res.menu);
      if (res.menu) {
        setTitle(res.menu.title);
        setNotes(res.menu.notes ?? "");
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t("common.unexpectedError"));
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => {
    void fetchMenu();
  }, [fetchMenu]);

  const validateAndSetFile = (file: File | undefined) => {
    if (!file) return;
    if (!ACCEPTED_TYPES.has(file.type.toLowerCase())) {
      toast.error(t("menu.invalidFileType"));
      return;
    }
    setSelectedFile(file);
  };

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedFile) {
      toast.error(t("menu.invalidFileType"));
      return;
    }

    setUploading(true);
    try {
      const formData = new FormData();
      formData.append("file", selectedFile);
      formData.append("title", title.trim() || "Restaurant Menu");
      formData.append("notes", notes.trim());

      const res = await apiRequest<{ menu: RestaurantMenuDTO }>("/api/menu", {
        method: "POST",
        body: formData,
      });

      setMenu(res.menu);
      setSelectedFile(null);
      setImageZoom(1);
      if (fileInputRef.current) fileInputRef.current.value = "";
      toast.success(t("menu.uploadedSuccess"));
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t("common.unexpectedError"));
    } finally {
      setUploading(false);
    }
  };

  const handleDelete = async () => {
    if (!menu) return;
    setDeleting(true);
    try {
      await apiRequest(`/api/menu/${menu.id}`, { method: "DELETE" });
      setMenu(null);
      setDeleteDialogOpen(false);
      toast.success(t("menu.deletedSuccess"));
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t("common.unexpectedError"));
    } finally {
      setDeleting(false);
    }
  };

  const isPdf = menu?.mimeType === "application/pdf";

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h2 className="text-xl sm:text-2xl font-bold tracking-tight">
          {t("menu.title")}
        </h2>
        <p className="text-sm text-muted-foreground">{t("menu.subtitle")}</p>
      </div>

      {/* Independent behavior notice */}
      <div className="flex items-start gap-2.5 rounded-xl border bg-muted/40 px-4 py-3 text-xs text-muted-foreground">
        <Info className="h-4 w-4 shrink-0 text-primary mt-0.5" />
        <span>{t("menu.independentNote")}</span>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Upload / Replace Card */}
        <Card className="lg:col-span-4 h-fit">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Upload className="h-4 w-4 text-primary" />
              {menu ? t("menu.replaceButton") : t("menu.uploadCardTitle")}
            </CardTitle>
            <CardDescription>{t("menu.uploadCardSubtitle")}</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleUpload} className="space-y-4">
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragActive(true);
                }}
                onDragLeave={() => setDragActive(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setDragActive(false);
                  validateAndSetFile(e.dataTransfer.files?.[0]);
                }}
                onClick={() => fileInputRef.current?.click()}
                className={cn(
                  "flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed px-4 py-8 text-center transition-colors",
                  dragActive
                    ? "border-primary bg-primary/5"
                    : "border-border hover:border-primary/60 hover:bg-muted/40"
                )}
              >
                <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-primary/10 text-primary">
                  <Upload className="h-6 w-6" />
                </div>
                <p className="text-sm font-medium">{t("menu.dropzoneTitle")}</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {t("menu.dropzoneHint")}
                </p>
                {selectedFile && (
                  <Badge variant="success" className="mt-3 max-w-full truncate">
                    {selectedFile.name} ({formatBytes(selectedFile.size)})
                  </Badge>
                )}
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
                  onChange={(e) => validateAndSetFile(e.target.files?.[0])}
                  className="hidden"
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="menu-title">{t("menu.menuTitleLabel")}</Label>
                <Input
                  id="menu-title"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder={t("menu.menuTitlePlaceholder")}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="menu-notes">
                  {t("menu.menuNotesLabel")} ({t("common.optional")})
                </Label>
                <Textarea
                  id="menu-notes"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder={t("menu.menuNotesPlaceholder")}
                />
              </div>

              <Button
                type="submit"
                className="w-full"
                disabled={!selectedFile || uploading}
              >
                {menu ? (
                  <RefreshCw className="h-4 w-4" />
                ) : (
                  <Upload className="h-4 w-4" />
                )}
                {uploading
                  ? t("common.saving")
                  : menu
                    ? t("menu.replaceButton")
                    : t("menu.uploadButton")}
              </Button>
            </form>

            {menu && (
              <div className="mt-6 space-y-2 border-t pt-4 text-xs">
                <p className="font-semibold text-sm">{t("menu.fileInfo")}</p>
                <div className="flex justify-between gap-2">
                  <span className="text-muted-foreground">
                    {t("menu.fileName")}:
                  </span>
                  <span className="font-medium truncate">{menu.originalName}</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-muted-foreground">
                    {t("menu.fileType")}:
                  </span>
                  <Badge variant="outline">
                    {isPdf ? "PDF" : menu.mimeType.replace("image/", "").toUpperCase()}
                  </Badge>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-muted-foreground">
                    {t("menu.fileSize")}:
                  </span>
                  <span>{formatBytes(menu.fileSize)}</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-muted-foreground">
                    {t("menu.uploadedAt")}:
                  </span>
                  <span>
                    {formatDisplayDate(
                      menu.uploadedAt.slice(0, 10),
                      settings.dateFormat,
                      language
                    )}
                  </span>
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Menu Preview Card */}
        <Card className="lg:col-span-8">
          <CardHeader>
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0">
                <CardTitle className="flex items-center gap-2 truncate">
                  {menu ? (
                    isPdf ? (
                      <FileText className="h-5 w-5 text-rose-500 shrink-0" />
                    ) : (
                      <ImageIcon className="h-5 w-5 text-emerald-500 shrink-0" />
                    )
                  ) : (
                    <BookOpen className="h-5 w-5 text-primary shrink-0" />
                  )}
                  <span className="truncate">
                    {menu ? menu.title : t("menu.currentMenuTitle")}
                  </span>
                </CardTitle>
                {menu?.notes && (
                  <CardDescription className="mt-1">{menu.notes}</CardDescription>
                )}
              </div>

              {menu && (
                <div className="flex flex-wrap items-center gap-2">
                  {!isPdf && (
                    <div className="inline-flex items-center rounded-lg border p-0.5">
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7"
                        onClick={() =>
                          setImageZoom((z) => Math.max(0.5, z - 0.25))
                        }
                      >
                        <ZoomOut className="h-3.5 w-3.5" />
                      </Button>
                      <span className="px-2 text-xs tabular-nums">
                        {Math.round(imageZoom * 100)}%
                      </span>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7"
                        onClick={() =>
                          setImageZoom((z) => Math.min(2.5, z + 0.25))
                        }
                      >
                        <ZoomIn className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  )}

                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setFullscreenOpen(true)}
                  >
                    <Maximize2 className="h-4 w-4" />
                    {t("menu.fullscreenPreview")}
                  </Button>

                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() =>
                      void downloadFileFromApi(menu.fileUrl, menu.originalName)
                    }
                  >
                    <Download className="h-4 w-4" />
                    {t("menu.downloadButton")}
                  </Button>

                  <Button variant="outline" size="sm" asChild>
                    <a href={menu.fileUrl} target="_blank" rel="noreferrer">
                      <ExternalLink className="h-4 w-4" />
                      {t("menu.openNewTab")}
                    </a>
                  </Button>

                  <Button
                    variant="destructive"
                    size="sm"
                    onClick={() => setDeleteDialogOpen(true)}
                  >
                    <Trash2 className="h-4 w-4" />
                    {t("menu.deleteButton")}
                  </Button>
                </div>
              )}
            </div>
          </CardHeader>

          <CardContent>
            {!loading && !menu ? (
              <EmptyState
                icon={BookOpen}
                title={t("menu.noMenuTitle")}
                description={t("menu.noMenuDesc")}
              />
            ) : menu ? (
              isPdf ? (
                <div className="overflow-hidden rounded-xl border bg-muted/30">
                  <iframe
                    src={menu.fileUrl}
                    title={menu.title}
                    className="h-[640px] w-full"
                  />
                </div>
              ) : (
                <div className="flex max-h-[680px] items-start justify-center overflow-auto rounded-xl border bg-muted/30 p-4">
                  <img
                    src={menu.fileUrl}
                    alt={menu.title}
                    style={{
                      transform: `scale(${imageZoom})`,
                      transformOrigin: "top center",
                    }}
                    className="max-w-full rounded-lg shadow-md transition-transform"
                  />
                </div>
              )
            ) : null}
          </CardContent>
        </Card>
      </div>

      {/* Fullscreen Preview Dialog */}
      <Dialog open={fullscreenOpen} onOpenChange={setFullscreenOpen}>
        <DialogContent className="max-w-5xl w-[95vw] h-[90vh] flex flex-col">
          <DialogHeader>
            <DialogTitle>{menu?.title ?? t("menu.title")}</DialogTitle>
          </DialogHeader>
          {menu && (
            <div className="flex-1 overflow-auto rounded-lg border bg-muted/20">
              {isPdf ? (
                <iframe
                  src={menu.fileUrl}
                  title={menu.title}
                  className="h-full w-full min-h-[70vh]"
                />
              ) : (
                <div className="flex justify-center p-4">
                  <img
                    src={menu.fileUrl}
                    alt={menu.title}
                    className="max-w-full rounded-lg shadow-lg"
                  />
                </div>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation */}
      <ConfirmDialog
        open={deleteDialogOpen}
        onOpenChange={setDeleteDialogOpen}
        title={t("menu.deleteConfirmTitle")}
        description={t("menu.deleteConfirmDesc")}
        confirmLabel={t("common.delete")}
        loading={deleting}
        onConfirm={handleDelete}
      />
    </div>
  );
}
