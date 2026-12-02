import { useCallback, useEffect, useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import {
  Plus,
  Search,
  Pencil,
  Trash2,
  UtensilsCrossed,
  ImagePlus,
  X,
  Info,
} from "lucide-react";
import type { FoodItemDTO, FoodItemStatus } from "@shared/types";
import { calculateExpectedProfitPerUnit } from "@shared/finance";
import { apiRequest } from "@/lib/api";
import { formatCurrency } from "@/lib/format";
import { useTranslation } from "@/i18n";
import { useSettings } from "@/hooks/useSettings";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { EmptyState } from "@/components/EmptyState";
import { toast } from "sonner";

const DEFAULT_CATEGORY_SUGGESTIONS = [
  "Snacks",
  "Fast Food",
  "Main Course",
  "Rice & Biryani",
  "Breakfast",
  "Beverages",
  "Desserts",
  "Other",
];

const formSchema = z.object({
  name: z.string().trim().min(1, "foodItems.validation.nameRequired").max(120),
  category: z
    .string()
    .trim()
    .min(1, "foodItems.validation.categoryRequired")
    .max(60),
  productionCost: z.coerce
    .number()
    .min(0, "foodItems.validation.nonNegativeCost")
    .max(1000000),
  sellingPrice: z.coerce
    .number()
    .min(0, "foodItems.validation.nonNegativePrice")
    .max(1000000),
  status: z.enum(["AVAILABLE", "UNAVAILABLE"]),
  description: z.string().max(500).optional(),
});

type FormValues = z.infer<typeof formSchema>;

export function FoodItemsPage() {
  const { t } = useTranslation();
  const { settings, refreshSettings } = useSettings();
  const sym = settings.currencySymbol || "৳";

  const [items, setItems] = useState<FoodItemDTO[]>([]);
  const [categories, setCategories] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState("ALL");

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<FoodItemDTO | null>(null);
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [removeImageFlag, setRemoveImageFlag] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<FoodItemDTO | null>(null);
  const [deleting, setDeleting] = useState(false);

  const form = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      name: "",
      category: "Snacks",
      productionCost: 0,
      sellingPrice: 0,
      status: "AVAILABLE",
      description: "",
    },
  });

  const watchedCost = form.watch("productionCost");
  const watchedPrice = form.watch("sellingPrice");
  const liveExpectedProfit = calculateExpectedProfitPerUnit(
    Number(watchedPrice) || 0,
    Number(watchedCost) || 0
  );

  const fetchItems = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (search.trim()) params.set("search", search.trim());
      if (categoryFilter !== "ALL") params.set("category", categoryFilter);
      if (statusFilter !== "ALL") params.set("status", statusFilter);

      const res = await apiRequest<{
        items: FoodItemDTO[];
        categories: string[];
      }>(`/api/food-items?${params.toString()}`);
      setItems(res.items);
      setCategories(res.categories);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t("common.unexpectedError"));
    } finally {
      setLoading(false);
    }
  }, [search, categoryFilter, statusFilter, t]);

  useEffect(() => {
    void fetchItems();
  }, [fetchItems]);

  const categoryOptions = useMemo(() => {
    const merged = new Set([...DEFAULT_CATEGORY_SUGGESTIONS, ...categories]);
    return Array.from(merged);
  }, [categories]);

  const openAddDialog = () => {
    setEditingItem(null);
    setImageFile(null);
    setImagePreview(null);
    setRemoveImageFlag(false);
    form.reset({
      name: "",
      category: "Snacks",
      productionCost: 0,
      sellingPrice: 0,
      status: "AVAILABLE",
      description: "",
    });
    setDialogOpen(true);
  };

  const openEditDialog = (item: FoodItemDTO) => {
    setEditingItem(item);
    setImageFile(null);
    setImagePreview(item.imageUrl);
    setRemoveImageFlag(false);
    form.reset({
      name: item.name,
      category: item.category,
      productionCost: item.productionCost,
      sellingPrice: item.sellingPrice,
      status: item.status,
      description: item.description ?? "",
    });
    setDialogOpen(true);
  };

  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImageFile(file);
    setRemoveImageFlag(false);
    setImagePreview(URL.createObjectURL(file));
  };

  const onSubmit = async (values: FormValues) => {
    setSubmitting(true);
    try {
      const formData = new FormData();
      formData.append("name", values.name);
      formData.append("category", values.category);
      formData.append("productionCost", String(values.productionCost));
      formData.append("sellingPrice", String(values.sellingPrice));
      formData.append("status", values.status);
      formData.append("description", values.description ?? "");
      if (imageFile) {
        formData.append("image", imageFile);
      } else if (removeImageFlag) {
        formData.append("removeImage", "true");
      }

      if (editingItem) {
        await apiRequest(`/api/food-items/${editingItem.id}`, {
          method: "PUT",
          body: formData,
        });
      } else {
        await apiRequest("/api/food-items", {
          method: "POST",
          body: formData,
        });
      }

      toast.success(t("foodItems.savedSuccess"));
      setDialogOpen(false);
      await fetchItems();
      await refreshSettings();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t("common.unexpectedError"));
    } finally {
      setSubmitting(false);
    }
  };

  const toggleStatus = async (item: FoodItemDTO) => {
    const nextStatus: FoodItemStatus =
      item.status === "AVAILABLE" ? "UNAVAILABLE" : "AVAILABLE";
    try {
      await apiRequest(`/api/food-items/${item.id}/status`, {
        method: "PATCH",
        body: JSON.stringify({ status: nextStatus }),
      });
      setItems((prev) =>
        prev.map((it) =>
          it.id === item.id ? { ...it, status: nextStatus } : it
        )
      );
      toast.success(t("foodItems.statusUpdated"));
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t("common.unexpectedError"));
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await apiRequest(`/api/food-items/${deleteTarget.id}`, {
        method: "DELETE",
      });
      toast.success(t("foodItems.deletedSuccess"));
      setDeleteTarget(null);
      await fetchItems();
      await refreshSettings();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t("common.unexpectedError"));
    } finally {
      setDeleting(false);
    }
  };

  const resolveError = (msg?: string) => (msg ? t(msg) : undefined);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl sm:text-2xl font-bold tracking-tight">
            {t("foodItems.title")}
          </h2>
          <p className="text-sm text-muted-foreground">
            {t("foodItems.subtitle")}
          </p>
        </div>
        <Button onClick={openAddDialog} className="self-start sm:self-auto">
          <Plus className="h-4 w-4" />
          {t("foodItems.addItem")}
        </Button>
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="p-4">
          <div className="grid gap-3 sm:grid-cols-12">
            <div className="relative sm:col-span-6">
              <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={t("foodItems.searchPlaceholder")}
                className="pl-9"
              />
            </div>

            <div className="sm:col-span-3">
              <Select value={categoryFilter} onValueChange={setCategoryFilter}>
                <SelectTrigger>
                  <SelectValue placeholder={t("foodItems.allCategories")} />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">
                    {t("foodItems.allCategories")}
                  </SelectItem>
                  {categories.map((cat) => (
                    <SelectItem key={cat} value={cat}>
                      {cat}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="sm:col-span-3">
              <Select value={statusFilter} onValueChange={setStatusFilter}>
                <SelectTrigger>
                  <SelectValue placeholder={t("foodItems.allStatuses")} />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">
                    {t("foodItems.allStatuses")}
                  </SelectItem>
                  <SelectItem value="AVAILABLE">
                    {t("foodItems.available")}
                  </SelectItem>
                  <SelectItem value="UNAVAILABLE">
                    {t("foodItems.unavailable")}
                  </SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Historical Price Note */}
      <div className="flex items-center gap-2.5 rounded-xl border bg-muted/40 px-4 py-2.5 text-xs text-muted-foreground">
        <Info className="h-4 w-4 shrink-0 text-primary" />
        <span>{t("foodItems.priceHistoryNote")}</span>
      </div>

      {/* Items Table */}
      <Card>
        <CardContent className="p-0">
          {!loading && items.length === 0 ? (
            <div className="p-6">
              <EmptyState
                icon={UtensilsCrossed}
                title={t("common.noData")}
                action={
                  <Button onClick={openAddDialog}>
                    <Plus className="h-4 w-4" />
                    {t("foodItems.addItem")}
                  </Button>
                }
              />
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t("foodItems.table.item")}</TableHead>
                  <TableHead>{t("foodItems.table.category")}</TableHead>
                  <TableHead className="text-right">
                    {t("foodItems.table.productionCost")}
                  </TableHead>
                  <TableHead className="text-right">
                    {t("foodItems.table.sellingPrice")}
                  </TableHead>
                  <TableHead className="text-right">
                    {t("foodItems.table.expectedProfit")}
                  </TableHead>
                  <TableHead>{t("foodItems.table.status")}</TableHead>
                  <TableHead className="text-right">
                    {t("common.actions")}
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {items.map((item) => (
                  <TableRow key={item.id}>
                    <TableCell>
                      <div className="flex items-center gap-3">
                        {item.imageUrl ? (
                          <img
                            src={item.imageUrl}
                            alt={item.name}
                            className="h-10 w-10 rounded-lg object-cover border shrink-0"
                          />
                        ) : (
                          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground">
                            <UtensilsCrossed className="h-4 w-4" />
                          </div>
                        )}
                        <div className="min-w-0">
                          <div className="font-semibold truncate">
                            {item.name}
                          </div>
                          {item.description && (
                            <div className="text-xs text-muted-foreground line-clamp-1">
                              {item.description}
                            </div>
                          )}
                        </div>
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge variant="secondary">{item.category}</Badge>
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {formatCurrency(item.productionCost, sym)}
                    </TableCell>
                    <TableCell className="text-right tabular-nums font-medium">
                      {formatCurrency(item.sellingPrice, sym)}
                    </TableCell>
                    <TableCell
                      className={`text-right tabular-nums font-semibold ${
                        item.expectedProfitPerUnit >= 0
                          ? "text-emerald-600 dark:text-emerald-400"
                          : "text-rose-600 dark:text-rose-400"
                      }`}
                    >
                      {formatCurrency(item.expectedProfitPerUnit, sym)}
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <Switch
                          checked={item.status === "AVAILABLE"}
                          onCheckedChange={() => void toggleStatus(item)}
                          aria-label={item.name}
                        />
                        <Badge
                          variant={
                            item.status === "AVAILABLE" ? "success" : "secondary"
                          }
                        >
                          {item.status === "AVAILABLE"
                            ? t("foodItems.available")
                            : t("foodItems.unavailable")}
                        </Badge>
                      </div>
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="inline-flex items-center gap-1">
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => openEditDialog(item)}
                          title={t("common.edit")}
                        >
                          <Pencil className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => setDeleteTarget(item)}
                          title={t("common.delete")}
                          className="text-destructive hover:text-destructive"
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* Add / Edit Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-xl">
          <DialogHeader>
            <DialogTitle>
              {editingItem
                ? t("foodItems.editItem")
                : t("foodItems.addItem")}
            </DialogTitle>
            <DialogDescription>
              {t("foodItems.priceHistoryNote")}
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="food-name">{t("foodItems.fields.name")}</Label>
                <Input
                  id="food-name"
                  placeholder={t("foodItems.fields.namePlaceholder")}
                  {...form.register("name")}
                />
                {form.formState.errors.name && (
                  <p className="text-xs text-destructive">
                    {resolveError(form.formState.errors.name.message)}
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="food-category">
                  {t("foodItems.fields.category")}
                </Label>
                <Input
                  id="food-category"
                  list="food-category-suggestions"
                  placeholder={t("foodItems.fields.categoryPlaceholder")}
                  {...form.register("category")}
                />
                <datalist id="food-category-suggestions">
                  {categoryOptions.map((c) => (
                    <option key={c} value={c} />
                  ))}
                </datalist>
                {form.formState.errors.category && (
                  <p className="text-xs text-destructive">
                    {resolveError(form.formState.errors.category.message)}
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label>{t("foodItems.fields.status")}</Label>
                <Select
                  value={form.watch("status")}
                  onValueChange={(val) =>
                    form.setValue("status", val as FoodItemStatus)
                  }
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="AVAILABLE">
                      {t("foodItems.available")}
                    </SelectItem>
                    <SelectItem value="UNAVAILABLE">
                      {t("foodItems.unavailable")}
                    </SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="food-cost">
                  {t("foodItems.fields.productionCost")}
                </Label>
                <Input
                  id="food-cost"
                  type="number"
                  step="0.01"
                  min="0"
                  {...form.register("productionCost")}
                />
                {form.formState.errors.productionCost && (
                  <p className="text-xs text-destructive">
                    {resolveError(form.formState.errors.productionCost.message)}
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="food-price">
                  {t("foodItems.fields.sellingPrice")}
                </Label>
                <Input
                  id="food-price"
                  type="number"
                  step="0.01"
                  min="0"
                  {...form.register("sellingPrice")}
                />
                {form.formState.errors.sellingPrice && (
                  <p className="text-xs text-destructive">
                    {resolveError(form.formState.errors.sellingPrice.message)}
                  </p>
                )}
              </div>
            </div>

            {/* Live Expected Profit Preview */}
            <div className="flex items-center justify-between rounded-lg border bg-muted/40 px-4 py-2.5">
              <span className="text-sm font-medium">
                {t("foodItems.fields.expectedProfit")}
              </span>
              <span
                className={`text-base font-bold tabular-nums ${
                  liveExpectedProfit >= 0
                    ? "text-emerald-600 dark:text-emerald-400"
                    : "text-rose-600 dark:text-rose-400"
                }`}
              >
                {formatCurrency(liveExpectedProfit, sym)}
              </span>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="food-desc">
                {t("foodItems.fields.description")} ({t("common.optional")})
              </Label>
              <Textarea
                id="food-desc"
                placeholder={t("foodItems.fields.descriptionPlaceholder")}
                {...form.register("description")}
              />
            </div>

            {/* Image Upload */}
            <div className="space-y-2">
              <Label>
                {t("foodItems.fields.image")} ({t("common.optional")})
              </Label>
              <div className="flex flex-wrap items-center gap-3">
                {imagePreview ? (
                  <div className="relative">
                    <img
                      src={imagePreview}
                      alt="Preview"
                      className="h-16 w-16 rounded-lg object-cover border"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        setImageFile(null);
                        setImagePreview(null);
                        setRemoveImageFlag(true);
                      }}
                      className="absolute -right-2 -top-2 rounded-full bg-destructive p-1 text-destructive-foreground shadow"
                      title={t("foodItems.fields.removeImage")}
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </div>
                ) : null}

                <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-dashed px-3 py-2 text-xs font-medium hover:bg-muted/50">
                  <ImagePlus className="h-4 w-4 text-primary" />
                  <span>
                    {imagePreview
                      ? t("foodItems.fields.changeImage")
                      : t("foodItems.fields.uploadImage")}
                  </span>
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/jpg,image/webp"
                    onChange={handleImageChange}
                    className="hidden"
                  />
                </label>
              </div>
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setDialogOpen(false)}
              >
                {t("common.cancel")}
              </Button>
              <Button type="submit" disabled={submitting}>
                {submitting ? t("common.saving") : t("common.save")}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation */}
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
        title={t("foodItems.deleteConfirmTitle")}
        description={t("foodItems.deleteConfirmDesc", {
          name: deleteTarget?.name ?? "",
        })}
        confirmLabel={t("common.delete")}
        loading={deleting}
        onConfirm={confirmDelete}
      />
    </div>
  );
}
