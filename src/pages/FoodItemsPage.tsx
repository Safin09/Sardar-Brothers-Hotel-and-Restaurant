import { useCallback, useEffect, useState } from "react";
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
  TrendingUp,
  TrendingDown,
  Power,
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
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { EmptyState } from "@/components/EmptyState";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

const QUICK_CATEGORIES = [
  "Snacks",
  "Fast Food",
  "Main Course",
  "Rice & Biryani",
  "Breakfast",
  "Beverages",
  "Desserts",
];

const formSchema = z.object({
  name: z.string().trim().min(1, "foodItems.validation.nameRequired").max(120),
  category: z
    .string()
    .trim()
    .min(1, "foodItems.validation.categoryRequired")
    .max(60),
  productionCost: z.coerce
    .number({ invalid_type_error: "foodItems.validation.nonNegativeCost" })
    .min(0, "foodItems.validation.nonNegativeCost")
    .max(1000000),
  sellingPrice: z.coerce
    .number({ invalid_type_error: "foodItems.validation.nonNegativePrice" })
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
      toast.error(
        err instanceof Error ? err.message : t("common.unexpectedError")
      );
    } finally {
      setLoading(false);
    }
  }, [search, categoryFilter, statusFilter, t]);

  useEffect(() => {
    void fetchItems();
  }, [fetchItems]);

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
      toast.error(
        err instanceof Error ? err.message : t("common.unexpectedError")
      );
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
      toast.error(
        err instanceof Error ? err.message : t("common.unexpectedError")
      );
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
      toast.error(
        err instanceof Error ? err.message : t("common.unexpectedError")
      );
    } finally {
      setDeleting(false);
    }
  };

  const resolveError = (msg?: string) => (msg ? t(msg) : undefined);

  return (
    <div className="space-y-5">
      {/* Header & Big CTA */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-[22px] sm:text-[26px] font-bold tracking-tight leading-snug">
            {t("foodItems.title")}
          </h2>
          <p className="text-sm sm:text-base text-muted-foreground">
            {t("foodItems.subtitle")}
          </p>
        </div>
        <Button
          size="lg"
          onClick={openAddDialog}
          data-testid="add-food-item-btn"
          className="w-full sm:w-auto h-12 text-base font-semibold shadow-sm"
        >
          <Plus className="h-5 w-5" />
          {t("foodItems.addItem")}
        </Button>
      </div>

      {/* Search & Filters */}
      <Card>
        <CardContent className="p-4">
          <div className="grid gap-3 sm:grid-cols-12">
            <div className="relative sm:col-span-6">
              <Search className="absolute left-3.5 top-3.5 h-4 w-4 text-muted-foreground" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={t("foodItems.searchPlaceholder")}
                className="pl-10"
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

      {/* Responsive Food Item Cards Grid */}
      {!loading && items.length === 0 ? (
        <EmptyState
          icon={UtensilsCrossed}
          title={t("foodItems.emptyTitle")}
          description={t("foodItems.emptyDesc")}
          action={
            <Button size="lg" onClick={openAddDialog}>
              <Plus className="h-5 w-5" />
              {t("foodItems.addItem")}
            </Button>
          }
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((item) => {
            const isAvailable = item.status === "AVAILABLE";
            const isProfitPositive = item.expectedProfitPerUnit >= 0;

            return (
              <Card
                key={item.id}
                className={cn(
                  "flex flex-col justify-between overflow-hidden transition-opacity",
                  !isAvailable && "opacity-75"
                )}
              >
                <CardContent className="p-4 sm:p-5 space-y-4">
                  {/* Top Info */}
                  <div className="flex items-start gap-3.5">
                    {item.imageUrl ? (
                      <img
                        src={item.imageUrl}
                        alt={item.name}
                        className="h-16 w-16 rounded-2xl object-cover border shrink-0 bg-muted"
                      />
                    ) : (
                      <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-primary/10 text-primary">
                        <UtensilsCrossed className="h-7 w-7" />
                      </div>
                    )}

                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="text-lg font-bold leading-snug break-words">
                          {item.name}
                        </h3>
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Badge variant="secondary">{item.category}</Badge>
                        <Badge variant={isAvailable ? "success" : "outline"}>
                          {isAvailable
                            ? t("foodItems.available")
                            : t("foodItems.unavailable")}
                        </Badge>
                      </div>
                    </div>
                  </div>

                  {item.description && (
                    <p className="text-sm text-muted-foreground line-clamp-2">
                      {item.description}
                    </p>
                  )}

                  {/* Pricing & Expected Profit Strip */}
                  <div className="grid grid-cols-3 gap-2 rounded-xl border bg-muted/35 p-3 text-center">
                    <div>
                      <p className="text-[11px] sm:text-xs text-muted-foreground">
                        {t("foodItems.table.sellingPrice")}
                      </p>
                      <p className="text-base sm:text-lg font-bold tabular-nums">
                        {formatCurrency(item.sellingPrice, sym)}
                      </p>
                    </div>
                    <div className="border-x px-1">
                      <p className="text-[11px] sm:text-xs text-muted-foreground">
                        {t("foodItems.table.productionCost")}
                      </p>
                      <p className="text-base sm:text-lg font-semibold tabular-nums text-muted-foreground">
                        {formatCurrency(item.productionCost, sym)}
                      </p>
                    </div>
                    <div>
                      <p className="text-[11px] sm:text-xs text-muted-foreground">
                        {t("foodItems.table.expectedProfit")}
                      </p>
                      <p
                        className={cn(
                          "text-base sm:text-lg font-bold tabular-nums flex items-center justify-center gap-0.5",
                          isProfitPositive
                            ? "text-emerald-600 dark:text-emerald-400"
                            : "text-rose-600 dark:text-rose-400"
                        )}
                      >
                        {isProfitPositive ? (
                          <TrendingUp className="h-3.5 w-3.5 shrink-0" />
                        ) : (
                          <TrendingDown className="h-3.5 w-3.5 shrink-0" />
                        )}
                        <span>
                          {item.expectedProfitPerUnit > 0 ? "+" : ""}
                          {formatCurrency(item.expectedProfitPerUnit, sym)}
                        </span>
                      </p>
                    </div>
                  </div>

                  {/* Clear Icon + Text Actions */}
                  <div className="grid grid-cols-3 gap-2 pt-1">
                    <Button
                      type="button"
                      variant={isAvailable ? "outline" : "secondary"}
                      size="sm"
                      onClick={() => void toggleStatus(item)}
                      className="w-full px-2"
                    >
                      <Power className="h-4 w-4 shrink-0" />
                      <span className="truncate">
                        {isAvailable
                          ? t("foodItems.disable")
                          : t("foodItems.enable")}
                      </span>
                    </Button>

                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => openEditDialog(item)}
                      className="w-full px-2"
                    >
                      <Pencil className="h-4 w-4 shrink-0" />
                      <span>{t("common.edit")}</span>
                    </Button>

                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => setDeleteTarget(item)}
                      className="w-full px-2 text-destructive border-destructive/30 hover:bg-destructive/10 hover:text-destructive"
                    >
                      <Trash2 className="h-4 w-4 shrink-0" />
                      <span>{t("common.delete")}</span>
                    </Button>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* Simple Add / Edit Food Item Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-lg rounded-2xl">
          <DialogHeader>
            <DialogTitle className="text-xl">
              {editingItem
                ? t("foodItems.editItem")
                : t("foodItems.addItem")}
            </DialogTitle>
            <DialogDescription>
              {t("foodItems.priceHistoryNote")}
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="food-name">{t("foodItems.fields.name")}</Label>
              <Input
                id="food-name"
                placeholder={t("foodItems.fields.namePlaceholder")}
                {...form.register("name")}
              />
              {form.formState.errors.name && (
                <p className="text-sm text-destructive">
                  {resolveError(form.formState.errors.name.message)}
                </p>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="food-category">
                {t("foodItems.fields.category")}
              </Label>
              <Input
                id="food-category"
                placeholder={t("foodItems.fields.categoryPlaceholder")}
                {...form.register("category")}
              />
              <div className="flex flex-wrap gap-1.5">
                {QUICK_CATEGORIES.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() =>
                      form.setValue("category", cat, { shouldValidate: true })
                    }
                    className={cn(
                      "rounded-full border px-3 py-1 text-xs font-medium transition-colors min-h-[32px]",
                      form.watch("category") === cat
                        ? "border-primary bg-primary/15 text-primary"
                        : "bg-muted/50 text-muted-foreground hover:text-foreground"
                    )}
                  >
                    {cat}
                  </button>
                ))}
              </div>
              {form.formState.errors.category && (
                <p className="text-sm text-destructive">
                  {resolveError(form.formState.errors.category.message)}
                </p>
              )}
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="food-cost">
                  {t("foodItems.fields.productionCost")}
                </Label>
                <Input
                  id="food-cost"
                  type="number"
                  inputMode="decimal"
                  step="0.01"
                  min="0"
                  placeholder={t("foodItems.fields.productionCostPlaceholder")}
                  {...form.register("productionCost")}
                />
                {form.formState.errors.productionCost && (
                  <p className="text-sm text-destructive">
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
                  inputMode="decimal"
                  step="0.01"
                  min="0"
                  placeholder={t("foodItems.fields.sellingPricePlaceholder")}
                  {...form.register("sellingPrice")}
                />
                {form.formState.errors.sellingPrice && (
                  <p className="text-sm text-destructive">
                    {resolveError(form.formState.errors.sellingPrice.message)}
                  </p>
                )}
              </div>
            </div>

            {/* Live Expected Profit Banner */}
            <div className="flex items-center justify-between rounded-xl border bg-muted/40 px-4 py-3">
              <span className="text-sm font-medium">
                {t("foodItems.fields.expectedProfit")}
              </span>
              <span
                className={cn(
                  "text-lg font-bold tabular-nums",
                  liveExpectedProfit >= 0
                    ? "text-emerald-600 dark:text-emerald-400"
                    : "text-rose-600 dark:text-rose-400"
                )}
              >
                {liveExpectedProfit > 0 ? "+" : ""}
                {formatCurrency(liveExpectedProfit, sym)}
              </span>
            </div>

            {/* Availability Switch */}
            <div className="flex items-center justify-between rounded-xl border p-3.5">
              <Label htmlFor="food-avail-switch" className="text-sm font-medium">
                {t("foodItems.fields.status")}
              </Label>
              <div className="flex items-center gap-2">
                <span className="text-xs text-muted-foreground">
                  {form.watch("status") === "AVAILABLE"
                    ? t("foodItems.available")
                    : t("foodItems.unavailable")}
                </span>
                <Switch
                  id="food-avail-switch"
                  checked={form.watch("status") === "AVAILABLE"}
                  onCheckedChange={(checked) =>
                    form.setValue(
                      "status",
                      checked ? "AVAILABLE" : "UNAVAILABLE"
                    )
                  }
                />
              </div>
            </div>

            {/* Optional Image */}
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
                      className="h-16 w-16 rounded-xl object-cover border"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        setImageFile(null);
                        setImagePreview(null);
                        setRemoveImageFlag(true);
                      }}
                      className="absolute -right-2 -top-2 rounded-full bg-destructive p-1.5 text-destructive-foreground shadow"
                      title={t("foodItems.fields.removeImage")}
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ) : null}

                <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-dashed px-4 min-h-[44px] text-sm font-medium hover:bg-muted/50">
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

            {/* Optional Description */}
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

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setDialogOpen(false)}
              >
                {t("common.cancel")}
              </Button>
              <Button type="submit" size="lg" disabled={submitting}>
                {submitting ? t("common.saving") : t("common.save")}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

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
