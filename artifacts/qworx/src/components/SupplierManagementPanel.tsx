import { ArrowDownLeft, ArrowUpRight, BookOpen, ChevronLeft, FileText, Megaphone, Minus, PackageOpen, Pencil, Plus, Send, Truck, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { Link } from "@tanstack/react-router";

import { Form } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  availabilityKey,
  type Availability,
  type BusinessProfile,
  type Material,
} from "@/lib/suppliers";
import {
  clearSavedSupplierProducts,
  clearLegacySupplierPosts,
  readSavedSupplierProducts,
  type SupplierPost,
} from "@/lib/supplier-local";
import { useI18n } from "@/lib/i18n";
import { useQworxState, type QworxState } from "@/lib/qworx";
import { useRequestUploadUrl } from "@workspace/api-client-react";
import { profileImageUrl } from "@/components/ProfileEditor";

type ProductDraft = {
  name: string;
  category: string;
  description: string;
  details: string;
  price: string;
  priceUnit: string;
  priceHidden: boolean;
  availability: Availability;
  quantity: string;
};

type PostDraft = {
  text: string;
  productId: string;
};

const MAX_IMAGE_BYTES = 1_400_000;

function readImage(file: File) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () =>
      typeof reader.result === "string" ? resolve(reader.result) : reject(new Error("read"));
    reader.onerror = () => reject(new Error("read"));
    reader.readAsDataURL(file);
  });
}

function materialName(material: Material, t: (key: never) => string) {
  if (material.name) return material.name;
  return material.nameKey ? t(material.nameKey as never) : "";
}

function materialCategory(material: Material, t: (key: never) => string) {
  if (material.category) return material.category;
  return material.categoryKey ? t(material.categoryKey as never) : "";
}

function offerCategory(category: string) {
  const value = category.toLowerCase();
  return /fabric|cloth|leather|قماش|جلد/.test(value)
    ? "fabric"
    : /foam|اسفنج|إسفنج/.test(value)
      ? "foam"
      : /wood|خشب/.test(value)
        ? "wood"
        : "accessories";
}

function offerUnit(unit: string) {
  const value = unit.toLowerCase();
  return /meter|metre|متر|\/m/.test(value)
    ? "meter"
    : /board|لوح/.test(value)
      ? "board"
      : /box|علبة/.test(value)
        ? "box"
        : /kg|كغ|كيلو/.test(value)
          ? "kg"
          : "piece";
}

export function SupplierManagementPanel({
  business,
  initialTab = "products",
  products,
  posts,
  cloudPosts,
  onPostsChange,
}: {
  business: Pick<BusinessProfile, "id">;
  initialTab?: "products" | "posts";
  products: Material[];
  posts: SupplierPost[];
  cloudPosts: NonNullable<QworxState["posts"]>;
  onPostsChange: (posts: SupplierPost[]) => void;
}) {
  const { t, dir } = useI18n();
  const { action } = useQworxState();
  const [tab, setTab] = useState<"products" | "posts" | "orders" | "ledger" | "invoices" | "payables" | "cash">(initialTab);
  const [productFormOpen, setProductFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [productImage, setProductImage] = useState<string | null>(null);
  const [postImages, setPostImages] = useState<string[]>([]);
  const [postImageFile, setPostImageFile] = useState<File | null>(null);
  const legacyMigrationStarted = useRef(false);
  const legacyProductMigrationStarted = useRef(false);
  const [mediaError, setMediaError] = useState("");
  const [storageError, setStorageError] = useState("");
  const [notice, setNotice] = useState("");
  const { state: cloudState, action: cloudAction, isLoading, isError, refetch } = useQworxState();
  const requestUploadUrl = useRequestUploadUrl();
  const supplierOrders = cloudState?.supplierOrders ?? [];
  const supplierOffers = (cloudState?.supplierOffers ?? []).filter(
    (offer) => offer.supplierId === business.id,
  );
  const supplierDebts = cloudState?.supplierDebts ?? [];
  const supplierInvoices = cloudState?.supplierInvoices ?? [];
  const supplierPayables = cloudState?.supplierPayables ?? [];
  const supplierMoneyMovements = cloudState?.supplierMoneyMovements ?? [];
  const financeSummary = cloudState?.supplierFinanceSummary;
  const workshops = cloudState?.workshopDirectory ?? [];
  const supplierPosts = cloudPosts.filter(
    (post) => post.workerId === business.id && post.authorRole === "supplier",
  );
  const [debtWorkshop, setDebtWorkshop] = useState("");
  const [debtAmount, setDebtAmount] = useState("");
  const [debtNote, setDebtNote] = useState("");
  const [broadcastText, setBroadcastText] = useState("وصلت بضاعة جديدة — تفقدوا عروضنا الحصرية.");
  const [invoiceCustomer, setInvoiceCustomer] = useState("");
  const [invoiceDescription, setInvoiceDescription] = useState("");
  const [invoiceAmount, setInvoiceAmount] = useState("");
  const [invoiceDueDate, setInvoiceDueDate] = useState("");
  const [payableProvider, setPayableProvider] = useState("");
  const [payableNote, setPayableNote] = useState("");
  const [payableAmount, setPayableAmount] = useState("");
  const [payableDueDate, setPayableDueDate] = useState("");
  const [movementKind, setMovementKind] = useState<"income" | "expense">("income");
  const [movementAmount, setMovementAmount] = useState("");
  const [movementReason, setMovementReason] = useState("");
  const [settlementAmount, setSettlementAmount] = useState<Record<string, string>>({});

  const productForm = useForm<ProductDraft>({
    defaultValues: {
      name: "",
      category: "",
      description: "",
      details: "",
      price: "",
      priceUnit: "",
      priceHidden: false,
      availability: "inStock",
      quantity: "0",
    },
  });
  const postForm = useForm<PostDraft>({ defaultValues: { text: "", productId: "" } });
  useEffect(() => {
    if (legacyMigrationStarted.current || !posts.length) return;
    legacyMigrationStarted.current = true;
    const marker = `qworx.shared-post-migration.v1.${business.id}`;
    if (localStorage.getItem(marker) === "done") {
      clearLegacySupplierPosts(business.id);
      onPostsChange([]);
      return;
    }
    void (async () => {
      try {
        const progressKey = `${marker}.progress`;
        const migrated = new Set<string>(JSON.parse(localStorage.getItem(progressKey) ?? "[]"));
        for (const post of posts) {
          const images = post.images;
          for (const [index, image] of images.entries()) {
            const migrationId = `${post.id}:${index}`;
            if (migrated.has(migrationId)) continue;
            let mediaUrl = image;
            if (!mediaUrl.startsWith("/objects/")) {
              const blob = await (await fetch(image)).blob();
              const file = new File([blob], `legacy-${index + 1}.jpg`, {
                type: blob.type || "image/jpeg",
              });
              const upload = await requestUploadUrl.mutateAsync({
                data: { name: file.name, size: file.size, contentType: file.type },
              });
              const response = await fetch(upload.uploadURL, {
                method: "PUT",
                headers: { "Content-Type": file.type },
                body: file,
              });
              if (!response.ok) throw new Error("Legacy image upload failed");
              mediaUrl = upload.objectPath;
            }
            const suffix = images.length > 1 ? ` (${index + 1}/${images.length})` : "";
            await cloudAction.mutateAsync({
              data: {
                action: "publishPost",
                data: { caption: `${post.text}${suffix}`, mediaUrl, mediaType: "photo" },
              },
            });
            migrated.add(migrationId);
            localStorage.setItem(progressKey, JSON.stringify([...migrated]));
          }
        }
        localStorage.setItem(marker, "done");
        localStorage.removeItem(progressKey);
        clearLegacySupplierPosts(business.id);
        onPostsChange([]);
      } catch {
        setMediaError("تعذر مزامنة بعض المنشورات القديمة. أعد فتح إدارة المنشورات للمحاولة.");
      }
    })();
  }, [business.id, posts, requestUploadUrl, cloudAction, onPostsChange]);
  useEffect(() => {
    if (legacyProductMigrationStarted.current) return;
    legacyProductMigrationStarted.current = true;
    const legacyProducts = readSavedSupplierProducts(business.id);
    if (!legacyProducts.length) return;
    const progressKey = `qworx.shared-product-migration.v1.${business.id}.progress`;
    void (async () => {
      try {
        const completed = new Set<string>(
          JSON.parse(localStorage.getItem(progressKey) ?? "[]") as string[],
        );
        for (const product of legacyProducts) {
          if (completed.has(product.id)) continue;
          const duplicate = products.some(
            (saved) =>
              materialName(saved, t as (key: never) => string)
                .trim()
                .toLowerCase() ===
                materialName(product, t as (key: never) => string)
                  .trim()
                  .toLowerCase() &&
              materialCategory(saved, t as (key: never) => string)
                .trim()
                .toLowerCase() ===
                materialCategory(product, t as (key: never) => string)
                  .trim()
                  .toLowerCase() &&
              (saved.description ?? "").trim() === (product.description ?? "").trim() &&
              (saved.details ?? "").trim() === (product.details ?? "").trim() &&
              (saved.price ?? null) === (product.price ?? null) &&
              (saved.priceUnit ?? "") === (product.priceUnit ?? "") &&
              Boolean(saved.priceHidden) === Boolean(product.priceHidden) &&
              saved.availability === product.availability &&
              (!product.image.startsWith("/objects/") || saved.image === product.image),
          );
          if (!duplicate) {
            let mediaUrl = product.image;
            if (!mediaUrl.startsWith("/objects/")) {
              const blob = await (await fetch(mediaUrl)).blob();
              const file = new File([blob], `legacy-product-${product.id}.jpg`, {
                type: blob.type || "image/jpeg",
              });
              const upload = await requestUploadUrl.mutateAsync({
                data: { name: file.name, size: file.size, contentType: file.type },
              });
              const response = await fetch(upload.uploadURL, {
                method: "PUT",
                headers: { "Content-Type": file.type },
                body: file,
              });
              if (!response.ok) throw new Error("Legacy product image upload failed");
              mediaUrl = upload.objectPath;
            }
            await cloudAction.mutateAsync({
              data: {
                action: "saveSupplierProduct",
                data: {
                  name: materialName(product, t as (key: never) => string),
                  category: materialCategory(product, t as (key: never) => string),
                  mediaUrl,
                  description: product.description ?? "",
                  details: product.details ?? "",
                  ...(typeof product.price === "number" ? { unitPrice: product.price } : {}),
                  priceUnit: product.priceUnit ?? "",
                  priceHidden: product.priceHidden ?? false,
                  availability: product.availability,
                  quantity: product.quantity,
                },
              },
            });
          }
          completed.add(product.id);
          localStorage.setItem(progressKey, JSON.stringify([...completed]));
        }
        if (legacyProducts.every((product) => completed.has(product.id))) {
          if (clearSavedSupplierProducts(business.id)) localStorage.removeItem(progressKey);
          setNotice("تم نقل المنتجات المحفوظة سابقاً إلى المتجر السحابي.");
        }
      } catch {
        setMediaError(
          "تعذر نقل بعض المنتجات القديمة. بقيت محفوظة على هذا الجهاز ويمكن إعادة المحاولة.",
        );
      }
    })();
  }, [business.id, cloudAction, products, requestUploadUrl, t]);
  const publishOffer = async (product: Material) => {
    if (product.priceHidden || typeof product.price !== "number") {
      setStorageError("أظهر السعر للتمكن من نشر العرض للموردين.");
      return;
    }
    try {
      await action.mutateAsync({
        data: {
          action: "publishSupplierOffer",
          data: {
            productId: product.id,
            materialName: materialName(product, t as (key: never) => string),
            category: offerCategory(materialCategory(product, t as (key: never) => string)),
            unit: offerUnit(product.priceUnit ?? ""),
            unitPrice: product.price,
            quantity: product.quantity ?? 0,
          },
        },
      });
      setNotice("تم نشر العرض في سوق الموردين.");
      setStorageError("");
    } catch {
      setStorageError("تعذر نشر العرض. تأكد من إعداد حساب المورد.");
    }
  };

  const resetProductForm = () => {
    setProductFormOpen(false);
    setEditingId(null);
    setProductImage(null);
    setMediaError("");
    setStorageError("");
    productForm.reset();
  };

  const startNewProduct = () => {
    setEditingId(null);
    setProductImage(null);
    setMediaError("");
    setStorageError("");
    setNotice("");
    productForm.reset({
      name: "",
      category: "",
      description: "",
      details: "",
      price: "",
      priceUnit: "",
      priceHidden: false,
      availability: "inStock",
      quantity: "0",
    });
    setProductFormOpen(true);
  };

  const editProduct = (product: Material) => {
    setEditingId(product.id);
    setProductImage(product.image);
    setMediaError("");
    setStorageError("");
    setNotice("");
    productForm.reset({
      name: materialName(product, t as (key: never) => string),
      category: materialCategory(product, t as (key: never) => string),
      description: product.description ?? "",
      details: product.details ?? "",
      price: product.price === undefined ? "" : String(product.price),
      priceUnit: product.priceUnit ?? "",
      priceHidden: product.priceHidden ?? false,
      availability: product.availability,
      quantity: String(product.quantity ?? 0),
    });
    setProductFormOpen(true);
  };

  const chooseProductImage = async (file?: File) => {
    setMediaError("");
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setMediaError(t("supplier.imageTypeError"));
      return;
    }
    if (file.size > MAX_IMAGE_BYTES) {
      setMediaError(t("supplier.mediaTooLarge"));
      return;
    }
    try {
      const upload = await requestUploadUrl.mutateAsync({
        data: { name: file.name, size: file.size, contentType: file.type },
      });
      const response = await fetch(upload.uploadURL, {
        method: "PUT",
        headers: { "Content-Type": file.type },
        body: file,
      });
      if (!response.ok) throw new Error("Upload failed");
      setProductImage(upload.objectPath);
    } catch {
      setMediaError("تعذر رفع صورة المنتج إلى التخزين السحابي.");
    }
  };

  const saveProduct = productForm.handleSubmit(async (values) => {
    if (!productImage) {
      setMediaError(t("supplier.imageRequired"));
      return;
    }
    const price = values.price.trim() ? Number(values.price) : undefined;
    if (price !== undefined && (!Number.isFinite(price) || price < 0)) {
      setMediaError(t("supplier.invalidPrice"));
      return;
    }
    try {
      await cloudAction.mutateAsync({
        data: {
          action: "saveSupplierProduct",
          data: {
            ...(editingId ? { productId: editingId } : {}),
            name: values.name.trim(),
            category: values.category.trim(),
            mediaUrl: productImage,
            description: values.description.trim(),
            details: values.details.trim(),
            unitPrice: price ?? null,
            priceUnit: values.priceUnit.trim(),
            priceHidden: values.priceHidden,
            availability: values.availability,
            quantity: Number(values.quantity),
          },
        },
      });
    } catch {
      setStorageError("تعذر حفظ تفاصيل المنتج في السحابة.");
      return;
    }
    setNotice(t(editingId ? "supplier.productUpdated" : "supplier.productSaved"));
    resetProductForm();
  });

  const deleteProduct = async (productId: string) => {
    if (!window.confirm("هل تريد حذف هذا المنتج من المتجر؟")) return;
    try {
      await cloudAction.mutateAsync({
        data: { action: "deleteSupplierProduct", data: { productId } },
      });
      setNotice("تم حذف المنتج من المتجر.");
      setStorageError("");
    } catch {
      setStorageError("تعذر حذف المنتج.");
    }
  };

  const adjustStock = async (offerId: string, quantityDelta: number) => {
    try {
      await cloudAction.mutateAsync({
        data: { action: "adjustSupplierOffer", data: { offerId, quantityDelta } },
      });
      setNotice("تم تحديث رصيد المخزون.");
      setStorageError("");
    } catch {
      setStorageError("تعذر تحديث رصيد المخزون.");
    }
  };

  const broadcastOffer = async () => {
    try {
      await cloudAction.mutateAsync({
        data: { action: "broadcastSupplierOffer", data: { message: broadcastText } },
      });
      setNotice("تم إرسال العرض إلى الورشات.");
      setStorageError("");
    } catch {
      setStorageError("تعذر إرسال العرض.");
    }
  };

  const addDebt = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    try {
      await cloudAction.mutateAsync({
        data: {
          action: "createSupplierDebt",
          data: {
            workshopId: debtWorkshop,
            amount: Number(debtAmount),
            note: debtNote,
          },
        },
      });
      setDebtAmount("");
      setDebtNote("");
      setNotice("تم تسجيل الدين.");
    } catch {
      setStorageError("تعذر تسجيل الدين. تحقق من الورشة والمبلغ.");
    }
  };

  const settleDebt = async (debtId: string, outstanding: number) => {
    const amount = Number(window.prompt("المبلغ المسدد بالدينار؟", String(outstanding)));
    if (!Number.isFinite(amount) || amount <= 0) return;
    try {
      await cloudAction.mutateAsync({
        data: { action: "settleSupplierDebt", data: { debtId, amount } },
      });
      setNotice("تم تحديث المبلغ المسدد.");
    } catch {
      setStorageError("تعذر تحديث الدين.");
    }
  };

  const saveInvoice = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    try {
      await cloudAction.mutateAsync({
        data: {
          action: "createSupplierInvoice",
          data: {
            customerName: invoiceCustomer.trim(),
            description: invoiceDescription.trim(),
            totalAmount: Number(invoiceAmount),
            dueDate: invoiceDueDate || null,
          },
        },
      });
      setInvoiceCustomer("");
      setInvoiceDescription("");
      setInvoiceAmount("");
      setInvoiceDueDate("");
      setNotice("تم إنشاء الفاتورة.");
      setStorageError("");
    } catch {
      setStorageError("تعذر إنشاء الفاتورة. تحقق من البيانات ثم أعد المحاولة.");
    }
  };

  const payInvoice = async (invoiceId: string) => {
    const amount = Number(settlementAmount[invoiceId]);
    if (!Number.isFinite(amount) || amount <= 0) return;
    try {
      await cloudAction.mutateAsync({
        data: { action: "recordSupplierInvoicePayment", data: { invoiceId, amount } },
      });
      setSettlementAmount((value) => ({ ...value, [invoiceId]: "" }));
      setNotice("تم تسجيل دفعة الفاتورة.");
      setStorageError("");
    } catch {
      setStorageError("تعذر تسجيل دفعة الفاتورة.");
    }
  };

  const savePayable = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    try {
      await cloudAction.mutateAsync({
        data: {
          action: "createSupplierPayable",
          data: {
            providerName: payableProvider.trim(),
            amount: Number(payableAmount),
            note: payableNote.trim(),
            dueDate: payableDueDate || null,
          },
        },
      });
      setPayableProvider("");
      setPayableNote("");
      setPayableAmount("");
      setPayableDueDate("");
      setNotice("تم تسجيل المستحق.");
      setStorageError("");
    } catch {
      setStorageError("تعذر تسجيل المستحق.");
    }
  };

  const settlePayable = async (payableId: string) => {
    const amount = Number(settlementAmount[payableId]);
    if (!Number.isFinite(amount) || amount <= 0) return;
    try {
      await cloudAction.mutateAsync({
        data: { action: "settleSupplierPayable", data: { payableId, amount } },
      });
      setSettlementAmount((value) => ({ ...value, [payableId]: "" }));
      setNotice("تم تسجيل سداد المستحق.");
      setStorageError("");
    } catch {
      setStorageError("تعذر تسجيل السداد.");
    }
  };

  const saveMovement = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    try {
      await cloudAction.mutateAsync({
        data: {
          action: "createSupplierMoneyMovement",
          data: {
            kind: movementKind,
            amount: Number(movementAmount),
            reason: movementReason.trim(),
          },
        },
      });
      setMovementAmount("");
      setMovementReason("");
      setNotice("تم تسجيل حركة النقد.");
      setStorageError("");
    } catch {
      setStorageError("تعذر تسجيل حركة النقد.");
    }
  };

  const choosePostImages = async (files: FileList | null) => {
    setMediaError("");
    if (!files?.length) return;
    if (files.length > 1) {
      setMediaError("اختر صورة واحدة لكل منشور.");
      return;
    }
    if ([...files].some((file) => !file.type.startsWith("image/"))) {
      setMediaError(t("supplier.imageTypeError"));
      return;
    }
    if ([...files].some((file) => file.size > MAX_IMAGE_BYTES)) {
      setMediaError(t("supplier.mediaTooLarge"));
      return;
    }
    try {
      const selectedFile = files.item(0);
      if (!selectedFile) return;
      setPostImageFile(selectedFile);
      setPostImages(await Promise.all([...files].map(readImage)));
    } catch {
      setMediaError(t("supplier.imageReadError"));
    }
  };

  const publishPost = postForm.handleSubmit(async (values) => {
    if (!postImages.length) {
      setMediaError(t("supplier.imageRequired"));
      return;
    }
    try {
      if (!postImageFile) return;
      const upload = await requestUploadUrl.mutateAsync({
        data: {
          name: postImageFile.name,
          size: postImageFile.size,
          contentType: postImageFile.type,
        },
      });
      const response = await fetch(upload.uploadURL, {
        method: "PUT",
        headers: { "Content-Type": postImageFile.type },
        body: postImageFile,
      });
      if (!response.ok) throw new Error("Image upload failed");
      await cloudAction.mutateAsync({
        data: {
          action: "publishPost",
          data: { caption: values.text.trim(), mediaUrl: upload.objectPath, mediaType: "photo" },
        },
      });
      setNotice(t("supplier.postPublished"));
      setPostImages([]);
      setPostImageFile(null);
      setMediaError("");
      setStorageError("");
      postForm.reset();
    } catch {
      setMediaError("تعذر نشر المنشور. حاول مرة أخرى.");
    }
  });

  return (
    <main dir={dir} className="min-h-[100dvh] bg-background px-4 pb-24 pt-5">
      <section
        aria-labelledby="supplier-management-title"
        data-testid="page-supplier-management"
        className="mx-auto w-full max-w-3xl rounded-[28px] border border-border bg-card p-5 shadow-[var(--shadow-soft)] sm:p-7"
      >
        <header className="flex items-start justify-between gap-4">
          <div>
            <h2
              id="supplier-management-title"
              className="text-2xl font-extrabold text-foreground"
            >
              إدارة المتجر
            </h2>
            <p className="mt-1 text-[12px] leading-relaxed text-muted-foreground">
              المنتجات والطلبات والحسابات اليومية في مكان واحد.
            </p>
          </div>
          <Link
            to="/suppliers/$supplierId"
            params={{ supplierId: business.id }}
            aria-label="العودة إلى ملف المتجر"
            data-testid="link-back-to-supplier-profile"
            className="inline-flex h-10 shrink-0 items-center gap-2 rounded-xl border border-border bg-surface px-3 text-xs font-bold"
          >
            <ChevronLeft className="size-4 rtl:rotate-180" />
            ملف المتجر
          </Link>
        </header>

        <div className="mt-5 flex gap-1.5 overflow-x-auto rounded-2xl bg-surface p-1">
          <button
            type="button"
            onClick={() => {
              setTab("products");
              setNotice("");
              setStorageError("");
            }}
            data-testid="tab-supplier-products"
            aria-pressed={tab === "products"}
            className={`shrink-0 rounded-xl px-3 py-2.5 text-[10px] font-bold ${tab === "products" ? "bg-card text-foreground shadow-sm" : "text-muted-foreground"}`}
          >
            {t("supplier.manageProducts")} ({products.length})
          </button>
          <button
            type="button"
            onClick={() => {
              setTab("posts");
              setNotice("");
              setStorageError("");
            }}
            data-testid="tab-supplier-posts"
            aria-pressed={tab === "posts"}
            className={`shrink-0 rounded-xl px-3 py-2.5 text-[10px] font-bold ${tab === "posts" ? "bg-card text-foreground shadow-sm" : "text-muted-foreground"}`}
          >
            {t("supplier.managePosts")} ({supplierPosts.length})
          </button>
          <button
            type="button"
            onClick={() => setTab("orders")}
            aria-pressed={tab === "orders"}
            data-testid="tab-supplier-orders"
            className={`shrink-0 rounded-xl px-3 py-2.5 text-[10px] font-bold ${tab === "orders" ? "bg-card text-foreground shadow-sm" : "text-muted-foreground"}`}
          >
            طلبيات ({supplierOrders.length})
          </button>
          <button
            type="button"
            onClick={() => setTab("ledger")}
            aria-pressed={tab === "ledger"}
            data-testid="tab-supplier-ledger"
            className={`shrink-0 rounded-xl px-3 py-2.5 text-[10px] font-bold ${tab === "ledger" ? "bg-card text-foreground shadow-sm" : "text-muted-foreground"}`}
          >
            مستحقات الورش
          </button>
          {([
            ["invoices", "الفواتير"],
            ["payables", "مستحقات الموردين"],
            ["cash", "حركة النقد"],
          ] as const).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              aria-pressed={tab === id}
              data-testid={`tab-supplier-${id}`}
              className={`shrink-0 rounded-xl px-3 py-2.5 text-[10px] font-bold ${tab === id ? "bg-card text-foreground shadow-sm" : "text-muted-foreground"}`}
            >
              {label}
            </button>
          ))}
        </div>

        {isLoading && !cloudState ? (
          <div aria-label="تحميل بيانات المتجر" className="mt-4 space-y-3">
            <div className="h-20 animate-pulse rounded-2xl bg-surface" />
            <div className="h-32 animate-pulse rounded-2xl bg-surface" />
          </div>
        ) : null}
        {isError ? (
          <div role="alert" className="mt-4 rounded-2xl border border-border bg-surface p-4 text-sm">
            <p className="font-bold">تعذر تحميل بيانات المتجر المالية.</p>
            <button type="button" onClick={() => void refetch()} className="mt-3 rounded-lg bg-foreground px-3 py-2 text-xs font-bold text-background">إعادة المحاولة</button>
          </div>
        ) : null}
        {notice ? (
          <p
            role="status"
            className="mt-4 rounded-2xl bg-surface px-3.5 py-3 text-[12px] font-bold"
          >
            {notice}
          </p>
        ) : null}
        {storageError ? (
          <p
            role="alert"
            className="mt-4 rounded-2xl bg-destructive/10 px-3.5 py-3 text-[12px] font-semibold text-destructive"
          >
            {storageError}
          </p>
        ) : null}
        {mediaError ? (
          <p
            role="alert"
            data-testid="alert-supplier-media-error"
            className="mt-4 rounded-2xl bg-destructive/10 px-3.5 py-3 text-[12px] font-semibold text-destructive"
          >
            {mediaError}
          </p>
        ) : null}

        {tab === "products" ? (
          <div className="mt-4">
            {!productFormOpen ? (
              <>
                <section className="mb-3 rounded-2xl border border-border bg-surface p-3">
                  <label className="mb-2 block text-[11px] font-bold">نشر عرض حصري للورشات</label>
                  <div className="flex gap-2">
                    <Input
                      value={broadcastText}
                      maxLength={180}
                      data-testid="input-supplier-broadcast-offer"
                      onChange={(event) => setBroadcastText(event.target.value)}
                      className="h-10 text-[11px]"
                    />
                    <button
                      type="button"
                      onClick={() => void broadcastOffer()}
                      disabled={cloudAction.isPending}
                      data-testid="button-broadcast-supplier-offer"
                      className="inline-flex shrink-0 items-center gap-1 rounded-xl bg-foreground px-3 text-[10px] font-bold text-background"
                    >
                      <Megaphone className="size-3.5" />
                      نشر
                    </button>
                  </div>
                </section>
                <button
                  type="button"
                  onClick={startNewProduct}
                  data-testid="button-supplier-add-product"
                  className="flex w-full items-center justify-center gap-2 rounded-2xl bg-foreground px-4 py-3 text-[12px] font-extrabold text-background"
                >
                  <Plus className="size-4" />
                  {t("supplier.addProduct")}
                </button>
                <div className="mt-3 space-y-2">
                  {products.map((product) => (
                    <div
                      key={product.id}
                      className="flex items-center gap-3 rounded-2xl border border-border p-3"
                    >
                      <img
                        src={profileImageUrl(product.image)}
                        alt=""
                        className="size-12 rounded-xl object-cover"
                        data-testid={`img-managed-product-${product.id}`}
                      />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[12px] font-bold">
                          {materialName(product, t as (key: never) => string)}
                        </p>
                        <p className="truncate text-[10.5px] text-muted-foreground">
                          {materialCategory(product, t as (key: never) => string)}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => void publishOffer(product)}
                        title="نشر العرض للموردين"
                        data-testid={`button-publish-offer-${product.id}`}
                        className="rounded-xl bg-surface px-2 py-2 text-[10px] font-bold"
                      >
                        نشر العرض
                      </button>
                      <button
                        type="button"
                        onClick={() => editProduct(product)}
                        aria-label={`${t("supplier.editProduct")}: ${materialName(product, t as (key: never) => string)}`}
                        data-testid={`button-edit-supplier-product-${product.id}`}
                        className="flex size-9 shrink-0 items-center justify-center rounded-xl border border-border"
                      >
                        <Pencil className="size-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => void deleteProduct(product.id)}
                        aria-label={`حذف ${materialName(product, t as (key: never) => string)}`}
                        data-testid={`button-delete-supplier-product-${product.id}`}
                        className="flex size-9 shrink-0 items-center justify-center rounded-xl border border-border text-destructive"
                      >
                        <X className="size-3.5" />
                      </button>
                    </div>
                  ))}
                  {!products.length ? (
                    <div className="rounded-2xl border border-dashed border-border bg-surface px-5 py-7 text-center">
                      <PackageOpen className="mx-auto size-6 text-muted-foreground" />
                      <p className="mt-2 text-sm font-bold">متجرك جاهز لإضافة أول منتج</p>
                      <p className="mt-1 text-xs text-muted-foreground">أضف صورة وسعراً وكمية ليظهر المنتج للورش.</p>
                    </div>
                  ) : null}
                </div>
                <h3 className="mb-2 mt-5 text-[12px] font-extrabold">المخزون والأسعار السحابية</h3>
                {supplierOffers.length ? (
                  supplierOffers.map((offer) => (
                    <article key={offer.id} className="mb-2 rounded-2xl border border-border p-3">
                      <div className="flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <p className="truncate text-[12px] font-bold">{offer.materialName}</p>
                          <p className="text-[10px] text-muted-foreground">
                            {new Intl.NumberFormat("fr-DZ").format(Number(offer.unitPrice))} دج /{" "}
                            {offer.unit}
                          </p>
                        </div>
                      <span className="text-[11px] font-bold">المتاح: {offer.quantity}</span>
                      </div>
                      <div className="mt-2 flex gap-2">
                        <button
                          type="button"
                          onClick={() => void adjustStock(offer.id, 1)}
                          data-testid={`button-increase-offer-stock-${offer.id}`}
                          className="flex flex-1 items-center justify-center gap-1 rounded-lg bg-surface py-2 text-[10px] font-bold"
                        >
                          <Plus className="size-3" />
                          تزويد
                        </button>
                        <button
                          type="button"
                          onClick={() => void adjustStock(offer.id, -1)}
                          disabled={Number(offer.quantity) <= 0}
                          data-testid={`button-decrease-offer-stock-${offer.id}`}
                          className="flex flex-1 items-center justify-center gap-1 rounded-lg bg-surface py-2 text-[10px] font-bold disabled:opacity-40"
                        >
                          <Minus className="size-3" />
                          خصم
                        </button>
                      </div>
                    </article>
                  ))
                ) : (
                  <p className="rounded-xl bg-surface p-3 text-[11px] text-muted-foreground">
                    احفظ منتجاً بسعر لإضافته إلى الكتالوج السحابي.
                  </p>
                )}
              </>
            ) : (
              <Form {...productForm}>
                <form onSubmit={saveProduct} className="space-y-3.5">
                  <h3 className="text-[14px] font-extrabold">
                    {t(editingId ? "supplier.editProduct" : "supplier.addProduct")}
                  </h3>
                  <label className="grid gap-1.5 text-[11px] font-bold">
                    {t("supplier.productName")}
                    <Input
                      maxLength={90}
                      data-testid="input-supplier-product-name"
                      {...productForm.register("name", { required: true })}
                    />
                  </label>
                  <label className="grid gap-1.5 text-[11px] font-bold">
                    {t("supplier.productCategory")}
                    <Input
                      maxLength={60}
                      placeholder={t("supplier.categoryPlaceholder")}
                      data-testid="input-supplier-product-category"
                      {...productForm.register("category", { required: true })}
                    />
                  </label>
                  <label className="grid gap-1.5 text-[11px] font-bold">
                    {t("supplier.productImage")}
                    <span className="relative flex min-h-11 items-center rounded-xl border border-border bg-surface px-3 text-xs font-semibold">
                      {productImage ? "تم اختيار الصورة" : "اختر صورة المنتج"}
                      <input
                        type="file"
                        accept="image/*"
                        aria-label="اختر صورة المنتج"
                        data-testid="input-supplier-product-image"
                        onChange={(event) => void chooseProductImage(event.currentTarget.files?.[0])}
                        className="absolute inset-0 cursor-pointer opacity-0"
                      />
                    </span>
                  </label>
                  {productImage ? (
                    <img
                      src={profileImageUrl(productImage)}
                      alt={t("supplier.productImage")}
                      className="max-h-44 w-full rounded-2xl object-cover"
                      data-testid="img-supplier-product-preview"
                    />
                  ) : null}
                  <label className="grid gap-1.5 text-[11px] font-bold">
                    {t("supplier.productDescription")}
                    <Textarea
                      maxLength={240}
                      rows={2}
                      data-testid="textarea-supplier-product-description"
                      {...productForm.register("description")}
                    />
                  </label>
                  <label className="grid gap-1.5 text-[11px] font-bold">
                    {t("supplier.productDetails")}
                    <Textarea
                      maxLength={240}
                      rows={2}
                      data-testid="textarea-supplier-product-details"
                      {...productForm.register("details")}
                    />
                  </label>
                  <div className="grid grid-cols-2 gap-2.5">
                    <label className="grid gap-1.5 text-[11px] font-bold">
                      {t("supplier.price")}
                      <Input
                        type="number"
                        min="0"
                        step="1"
                        inputMode="decimal"
                        data-testid="input-supplier-product-price"
                        {...productForm.register("price")}
                      />
                    </label>
                    <label className="grid gap-1.5 text-[11px] font-bold">
                      {t("supplier.priceUnit")}
                      <Input
                        maxLength={30}
                        placeholder={t("supplier.priceUnitPlaceholder")}
                        data-testid="input-supplier-product-unit"
                        {...productForm.register("priceUnit")}
                      />
                    </label>
                  </div>
                  <label className="grid gap-1.5 text-[11px] font-bold">
                    كمية المنتج في المخزن
                    <Input
                      type="number"
                      min="0"
                      step="1"
                      inputMode="numeric"
                      data-testid="input-supplier-product-quantity"
                      {...productForm.register("quantity", { required: true, min: 0 })}
                    />
                  </label>
                  <label className="flex items-center gap-2 text-[11px] font-semibold text-secondary-foreground">
                    <input
                      type="checkbox"
                      data-testid="checkbox-hide-supplier-price"
                      className="size-4 accent-foreground"
                      {...productForm.register("priceHidden")}
                    />
                    {t("supplier.hidePrice")}
                  </label>
                  <label className="grid gap-1.5 text-[11px] font-bold">
                    {t("supplier.availability")}
                    <select
                      data-testid="select-supplier-product-availability"
                      className="h-11 rounded-xl border border-border bg-background px-3 text-[12px]"
                      {...productForm.register("availability")}
                    >
                      {(["inStock", "limited", "onOrder"] as Availability[]).map((availability) => (
                        <option key={availability} value={availability}>
                          {t(availabilityKey[availability])}
                        </option>
                      ))}
                    </select>
                  </label>
                  {mediaError ? (
                    <p role="alert" className="text-[11px] font-semibold text-destructive">
                      {mediaError}
                    </p>
                  ) : null}
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={resetProductForm}
                      className="flex-1 rounded-xl border border-border px-3 py-3 text-[11px] font-bold"
                    >
                      {t("supplier.cancel")}
                    </button>
                    <button
                      type="submit"
                      disabled={cloudAction.isPending || requestUploadUrl.isPending}
                      data-testid="button-save-supplier-product"
                      className="flex-1 rounded-xl bg-foreground px-3 py-3 text-[11px] font-extrabold text-background disabled:opacity-50"
                    >
                      {cloudAction.isPending || requestUploadUrl.isPending
                        ? "جارٍ الحفظ…"
                        : t("supplier.saveProduct")}
                    </button>
                  </div>
                </form>
              </Form>
            )}
          </div>
        ) : tab === "posts" ? (
          <div className="mt-4">
            {supplierPosts.length ? (
              <div className="mb-4 space-y-2">
                {supplierPosts.slice(0, 6).map((post) => (
                  <div
                    key={post.id}
                    className="flex items-center gap-3 rounded-2xl border border-border p-3"
                  >
                    {post.mediaUrl ? (
                      <img
                        src={profileImageUrl(post.mediaUrl)}
                        alt=""
                        className="size-12 shrink-0 rounded-xl object-cover"
                      />
                    ) : (
                      <span className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-surface text-xs font-bold">
                        Q
                      </span>
                    )}
                    <p className="line-clamp-2 text-[11px] leading-relaxed">{post.caption}</p>
                  </div>
                ))}
              </div>
            ) : (
              <p className="mb-4 rounded-xl bg-surface p-3 text-[11px] text-muted-foreground">
                لا توجد منشورات محفوظة في حساب المورد بعد.
              </p>
            )}
            <Form {...postForm}>
              <form onSubmit={publishPost} className="space-y-3.5">
                <label className="grid gap-1.5 text-[11px] font-bold">
                  {t("supplier.postText")}
                  <Textarea
                    maxLength={360}
                    rows={3}
                    data-testid="textarea-supplier-post-text"
                    {...postForm.register("text", { required: true, minLength: 4 })}
                  />
                </label>
                <label className="grid gap-1.5 text-[11px] font-bold">
                  {t("supplier.postImages")}
                    <span className="relative flex min-h-11 items-center rounded-xl border border-border bg-surface px-3 text-xs font-semibold">
                      {postImages.length ? "تم اختيار صورة المنشور" : "اختر صورة للمنشور"}
                      <input
                        type="file"
                        accept="image/*"
                        aria-label="اختر صورة للمنشور"
                        data-testid="input-supplier-post-images"
                        onChange={(event) => void choosePostImages(event.currentTarget.files)}
                        className="absolute inset-0 cursor-pointer opacity-0"
                      />
                    </span>
                </label>
                {postImages.length ? (
                  <div className="grid grid-cols-3 gap-2">
                    {postImages.map((image, index) => (
                      <img
                        key={`${index}-${image.slice(0, 24)}`}
                        src={image}
                        alt=""
                        className="aspect-square w-full rounded-xl object-cover"
                      />
                    ))}
                  </div>
                ) : null}
                <label className="grid gap-1.5 text-[11px] font-bold">
                  {t("supplier.attachProduct")}
                  <select
                    data-testid="select-supplier-post-product"
                    className="h-11 rounded-xl border border-border bg-background px-3 text-[12px]"
                    {...postForm.register("productId")}
                  >
                    <option value="">{t("supplier.noLinkedProduct")}</option>
                    {products.map((product) => (
                      <option key={product.id} value={product.id}>
                        {materialName(product, t as (key: never) => string)}
                      </option>
                    ))}
                  </select>
                </label>
                {mediaError ? (
                  <p role="alert" className="text-[11px] font-semibold text-destructive">
                    {mediaError}
                  </p>
                ) : null}
                <button
                  type="submit"
                  data-testid="button-publish-supplier-post"
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-foreground px-3 py-3 text-[11px] font-extrabold text-background"
                >
                  <Send className="size-3.5" />
                  {t("supplier.publishPost")}
                </button>
              </form>
            </Form>
          </div>
        ) : tab === "orders" ? (
          <div className="mt-4 space-y-2">
            {supplierOrders.length ? (
              supplierOrders.map((order) => (
                <article key={order.id} className="rounded-2xl border border-border p-3">
                  <div className="flex justify-between gap-2">
                    <strong className="text-xs">
                      {order.materialName} · {order.quantity}
                    </strong>
                    <span className="text-[10px]">
                      {order.status === "preparing"
                        ? "قيد التحضير"
                        : order.status === "pending"
                          ? "قيد التحضير"
                        : order.status === "confirmed"
                          ? "تم التأكيد"
                          : order.status === "delivered"
                            ? "تم التوصيل"
                            : "تم الاستلام"}
                    </span>
                  </div>
                  <p className="mt-1 text-[10px] text-muted-foreground">
                    {order.workshopName} ·{" "}
                    {new Intl.NumberFormat("fr-DZ").format(Number(order.totalPrice))} دج
                  </p>
                  {(order.status === "preparing" || order.status === "pending" || order.status === "confirmed") && (
                    <button
                      type="button"
                      disabled={cloudAction.isPending}
                      onClick={() =>
                        void cloudAction
                          .mutateAsync({
                            data: {
                              action: "updatePurchaseOrderStatus",
                              data: { orderId: order.id, status: "delivered" },
                            },
                          })
                          .then(() => setNotice("تم تسجيل الطلبية كمُسلّمة."))
                          .catch(() => setStorageError("تعذر تحديث حالة الطلبية."))
                      }
                      className="mt-2 inline-flex items-center gap-1 rounded-lg bg-foreground px-3 py-2 text-[10px] font-bold text-background"
                    >
                      <Truck className="size-3" />
                      تسجيل التسليم
                    </button>
                  )}
                </article>
              ))
            ) : (
              <p className="rounded-2xl bg-surface p-4 text-xs text-muted-foreground">
                لا توجد طلبيات واردة.
              </p>
            )}
          </div>
        ) : tab === "ledger" ? (
          <div className="mt-4 space-y-3">
            <form
              onSubmit={(event) => void addDebt(event)}
              className="space-y-2 rounded-2xl border border-border p-3"
            >
              <div className="flex items-center gap-2 text-[12px] font-extrabold">
                <BookOpen className="size-4" />
                تسجيل دين ورشة
              </div>
              <select
                value={debtWorkshop}
                onChange={(event) => setDebtWorkshop(event.target.value)}
                required
                data-testid="select-supplier-debt-workshop"
                className="h-10 w-full rounded-xl border border-border bg-background px-3 text-[11px]"
              >
                <option value="">اختر الورشة</option>
                {workshops.map((workshop) => (
                  <option key={workshop.id} value={workshop.id}>
                    {workshop.name}
                  </option>
                ))}
              </select>
              <div className="grid grid-cols-2 gap-2">
                <Input
                  type="number"
                  min="1"
                  value={debtAmount}
                  onChange={(event) => setDebtAmount(event.target.value)}
                  data-testid="input-supplier-debt-amount"
                  placeholder="المبلغ دج"
                  required
                />
                <Input
                  value={debtNote}
                  onChange={(event) => setDebtNote(event.target.value)}
                  maxLength={200}
                  data-testid="input-supplier-debt-note"
                  placeholder="ملاحظة"
                />
              </div>
              <button
                type="submit"
                data-testid="button-save-supplier-debt"
                className="w-full rounded-xl bg-foreground py-2.5 text-[11px] font-bold text-background"
              >
                حفظ الدين
              </button>
            </form>
            {supplierDebts.length ? (
              supplierDebts.map((debt) => {
                const remaining = Math.max(0, Number(debt.amount) - Number(debt.paidAmount));
                return (
                  <article key={debt.id} className="rounded-2xl border border-border p-3">
                    <div className="flex items-start justify-between gap-2">
                      <strong className="text-[12px]">{debt.workshopName}</strong>
                      <span className="text-[10px] font-bold text-destructive">
                        {new Intl.NumberFormat("fr-DZ").format(remaining)} دج مستحق
                      </span>
                    </div>
                    <p className="mt-1 text-[10px] text-muted-foreground">
                      الأصل {new Intl.NumberFormat("fr-DZ").format(Number(debt.amount))} دج · مسدد{" "}
                      {new Intl.NumberFormat("fr-DZ").format(Number(debt.paidAmount))} دج
                    </p>
                    {debt.note ? (
                      <p className="mt-1 text-[10px] text-muted-foreground">{debt.note}</p>
                    ) : null}
                    {remaining > 0 ? (
                      <button
                        type="button"
                        onClick={() => void settleDebt(debt.id, remaining)}
                        className="mt-2 rounded-lg bg-surface px-3 py-2 text-[10px] font-bold"
                      >
                        تسجيل سداد
                      </button>
                    ) : null}
                  </article>
                );
              })
            ) : (
              <p className="rounded-xl bg-surface p-4 text-center text-[11px] text-muted-foreground">
                لا توجد ديون مسجلة.
              </p>
            )}
          </div>
        ) : tab === "invoices" ? (
          <div className="mt-4 space-y-4">
            <section className="grid grid-cols-2 gap-2">
              <div className="rounded-2xl bg-surface p-4">
                <p className="text-[10px] text-muted-foreground">إجمالي الدخل</p>
                <p className="mt-1 text-lg font-extrabold">{new Intl.NumberFormat("ar-DZ").format(Number(financeSummary?.totalIncome ?? 0))} دج</p>
              </div>
              <div className="rounded-2xl bg-surface p-4">
                <p className="text-[10px] text-muted-foreground">إجمالي المصروفات</p>
                <p className="mt-1 text-lg font-extrabold">{new Intl.NumberFormat("ar-DZ").format(Number(financeSummary?.totalExpenses ?? 0))} دج</p>
              </div>
            </section>
            <form onSubmit={(event) => void saveInvoice(event)} className="space-y-2 rounded-2xl border border-border p-4">
              <h3 className="flex items-center gap-2 text-sm font-extrabold"><FileText className="size-4" />فاتورة جديدة</h3>
              <Input value={invoiceCustomer} onChange={(event) => setInvoiceCustomer(event.target.value)} placeholder="اسم الورشة أو العميل" maxLength={100} required data-testid="input-supplier-invoice-customer" />
              <Input value={invoiceDescription} onChange={(event) => setInvoiceDescription(event.target.value)} placeholder="وصف الفاتورة" maxLength={200} required data-testid="input-supplier-invoice-description" />
              <div className="grid grid-cols-2 gap-2">
                <Input type="number" min="1" value={invoiceAmount} onChange={(event) => setInvoiceAmount(event.target.value)} placeholder="الإجمالي بالدينار" required data-testid="input-supplier-invoice-amount" />
                <Input type="date" value={invoiceDueDate} onChange={(event) => setInvoiceDueDate(event.target.value)} aria-label="تاريخ استحقاق الفاتورة" data-testid="input-supplier-invoice-due-date" />
              </div>
              <button type="submit" disabled={cloudAction.isPending} data-testid="button-create-supplier-invoice" className="w-full rounded-xl bg-foreground py-3 text-xs font-bold text-background disabled:opacity-50">إنشاء الفاتورة</button>
            </form>
            <div className="space-y-2">
              {supplierInvoices.length ? supplierInvoices.map((invoice) => {
                const remaining = Math.max(0, Number(invoice.totalAmount) - Number(invoice.paidAmount));
                return <article key={invoice.id} className="rounded-2xl border border-border p-4" data-testid={`card-supplier-invoice-${invoice.id}`}>
                  <div className="flex justify-between gap-3">
                    <div><p className="text-sm font-extrabold">فاتورة {invoice.invoiceNumber || invoice.id.slice(0, 8)}</p><p className="mt-1 text-xs text-muted-foreground">{invoice.customerName} · {invoice.description}</p></div>
                    <span className="shrink-0 text-sm font-extrabold">{new Intl.NumberFormat("ar-DZ").format(Number(invoice.totalAmount))} دج</span>
                  </div>
                  <p className="mt-2 text-[11px] text-muted-foreground">مدفوع {new Intl.NumberFormat("ar-DZ").format(Number(invoice.paidAmount))} دج · متبقٍ {new Intl.NumberFormat("ar-DZ").format(remaining)} دج{invoice.dueDate ? ` · الاستحقاق ${invoice.dueDate}` : ""}</p>
                  {remaining > 0 ? <div className="mt-3 flex gap-2">
                    <Input type="number" min="1" max={remaining} value={settlementAmount[invoice.id] ?? ""} onChange={(event) => setSettlementAmount((value) => ({ ...value, [invoice.id]: event.target.value }))} placeholder="مبلغ الدفعة" aria-label={`مبلغ دفعة الفاتورة ${invoice.invoiceNumber || invoice.id.slice(0, 8)}`} data-testid={`input-invoice-payment-${invoice.id}`} />
                    <button type="button" disabled={cloudAction.isPending} onClick={() => void payInvoice(invoice.id)} data-testid={`button-record-invoice-payment-${invoice.id}`} className="shrink-0 rounded-xl bg-surface px-4 text-xs font-bold">تسجيل دفعة</button>
                  </div> : <p className="mt-2 text-xs font-bold text-primary">مسددة بالكامل</p>}
                </article>;
              }) : <p className="rounded-2xl border border-dashed border-border p-6 text-center text-sm text-muted-foreground">لا توجد فواتير بعد. أنشئ فاتورة لتسجيل المستحقات والمدفوعات.</p>}
            </div>
          </div>
        ) : tab === "payables" ? (
          <div className="mt-4 space-y-4">
            <form onSubmit={(event) => void savePayable(event)} className="space-y-2 rounded-2xl border border-border p-4">
              <h3 className="flex items-center gap-2 text-sm font-extrabold"><ArrowUpRight className="size-4" />مستحق جديد لمزوّد</h3>
              <Input value={payableProvider} onChange={(event) => setPayableProvider(event.target.value)} placeholder="اسم المزوّد" maxLength={100} required data-testid="input-supplier-payable-provider" />
              <Input value={payableNote} onChange={(event) => setPayableNote(event.target.value)} placeholder="سبب أو ملاحظة" maxLength={200} data-testid="input-supplier-payable-note" />
              <div className="grid grid-cols-2 gap-2">
                <Input type="number" min="1" value={payableAmount} onChange={(event) => setPayableAmount(event.target.value)} placeholder="المبلغ بالدينار" required data-testid="input-supplier-payable-amount" />
                <Input type="date" value={payableDueDate} onChange={(event) => setPayableDueDate(event.target.value)} aria-label="تاريخ الاستحقاق" data-testid="input-supplier-payable-due-date" />
              </div>
              <button type="submit" disabled={cloudAction.isPending} data-testid="button-create-supplier-payable" className="w-full rounded-xl bg-foreground py-3 text-xs font-bold text-background disabled:opacity-50">حفظ المستحق</button>
            </form>
            {supplierPayables.length ? supplierPayables.map((payable) => {
              const remaining = Math.max(0, Number(payable.amount) - Number(payable.paidAmount));
              return <article key={payable.id} className="rounded-2xl border border-border p-4" data-testid={`card-supplier-payable-${payable.id}`}>
                <div className="flex items-start justify-between gap-3"><div><p className="text-sm font-extrabold">{payable.providerName}</p>{payable.note ? <p className="mt-1 text-xs text-muted-foreground">{payable.note}</p> : null}</div><strong className="text-sm">{new Intl.NumberFormat("ar-DZ").format(remaining)} دج</strong></div>
                <p className="mt-2 text-[11px] text-muted-foreground">الأصل {new Intl.NumberFormat("ar-DZ").format(Number(payable.amount))} دج · مدفوع {new Intl.NumberFormat("ar-DZ").format(Number(payable.paidAmount))} دج{payable.dueDate ? ` · الاستحقاق ${payable.dueDate}` : ""}</p>
                {remaining > 0 ? <div className="mt-3 flex gap-2"><Input type="number" min="1" max={remaining} value={settlementAmount[payable.id] ?? ""} onChange={(event) => setSettlementAmount((value) => ({ ...value, [payable.id]: event.target.value }))} placeholder="مبلغ السداد" aria-label={`مبلغ سداد ${payable.providerName}`} data-testid={`input-payable-settlement-${payable.id}`} /><button type="button" disabled={cloudAction.isPending} onClick={() => void settlePayable(payable.id)} data-testid={`button-settle-supplier-payable-${payable.id}`} className="shrink-0 rounded-xl bg-surface px-4 text-xs font-bold">تسجيل السداد</button></div> : <p className="mt-2 text-xs font-bold text-primary">مسدد بالكامل</p>}
              </article>;
            }) : <p className="rounded-2xl border border-dashed border-border p-6 text-center text-sm text-muted-foreground">لا توجد مستحقات للمزوّدين مسجلة.</p>}
          </div>
        ) : (
          <div className="mt-4 space-y-4">
            <section className="grid grid-cols-2 gap-2">
              <div className="rounded-2xl bg-surface p-3"><p className="text-[10px] text-muted-foreground">إجمالي الدخل</p><p className="mt-1 text-sm font-extrabold">{new Intl.NumberFormat("ar-DZ").format(Number(financeSummary?.totalIncome ?? 0))} دج</p></div>
              <div className="rounded-2xl bg-surface p-3"><p className="text-[10px] text-muted-foreground">إجمالي المصروفات</p><p className="mt-1 text-sm font-extrabold">{new Intl.NumberFormat("ar-DZ").format(Number(financeSummary?.totalExpenses ?? 0))} دج</p></div>
              <div className="col-span-2 rounded-2xl bg-foreground p-3 text-background"><p className="text-[10px] opacity-75">الرصيد الصافي</p><p className="mt-1 text-sm font-extrabold">{new Intl.NumberFormat("ar-DZ").format(Number(financeSummary?.balance ?? 0))} دج</p></div>
            </section>
            <form onSubmit={(event) => void saveMovement(event)} className="space-y-2 rounded-2xl border border-border p-4">
              <h3 className="text-sm font-extrabold">تسجيل حركة نقدية</h3>
              <div className="grid grid-cols-2 gap-2">
                <button type="button" onClick={() => setMovementKind("income")} aria-pressed={movementKind === "income"} className={`flex items-center justify-center gap-2 rounded-xl py-2.5 text-xs font-bold ${movementKind === "income" ? "bg-foreground text-background" : "bg-surface"}`}><ArrowDownLeft className="size-4" />دخل</button>
                <button type="button" onClick={() => setMovementKind("expense")} aria-pressed={movementKind === "expense"} className={`flex items-center justify-center gap-2 rounded-xl py-2.5 text-xs font-bold ${movementKind === "expense" ? "bg-foreground text-background" : "bg-surface"}`}><ArrowUpRight className="size-4" />مصروف</button>
              </div>
              <Input type="number" min="1" value={movementAmount} onChange={(event) => setMovementAmount(event.target.value)} placeholder="المبلغ بالدينار" required data-testid="input-supplier-movement-amount" />
              <Input value={movementReason} onChange={(event) => setMovementReason(event.target.value)} placeholder="سبب الحركة" maxLength={200} required data-testid="input-supplier-movement-reason" />
              <button type="submit" disabled={cloudAction.isPending} data-testid="button-create-supplier-money-movement" className="w-full rounded-xl bg-foreground py-3 text-xs font-bold text-background disabled:opacity-50">حفظ الحركة</button>
            </form>
            {supplierMoneyMovements.length ? supplierMoneyMovements.map((movement) => <article key={movement.id} className="flex items-center justify-between gap-3 rounded-2xl border border-border p-4" data-testid={`row-supplier-money-movement-${movement.id}`}>
              <div className="flex items-center gap-3"><span className={`flex size-9 items-center justify-center rounded-xl ${movement.kind === "income" ? "bg-primary/10 text-primary" : "bg-destructive/10 text-destructive"}`}>{movement.kind === "income" ? <ArrowDownLeft className="size-4" /> : <ArrowUpRight className="size-4" />}</span><div><p className="text-xs font-bold">{movement.reason}</p><p className="mt-1 text-[10px] text-muted-foreground">{new Date(movement.createdAt).toLocaleDateString("ar-DZ")}</p></div></div>
              <strong className={`shrink-0 text-sm ${movement.kind === "income" ? "text-primary" : "text-destructive"}`}>{movement.kind === "expense" ? "−" : "+"}{new Intl.NumberFormat("ar-DZ").format(Number(movement.amount))} دج</strong>
            </article>) : <p className="rounded-2xl border border-dashed border-border p-6 text-center text-sm text-muted-foreground">لم تسجل حركات نقدية بعد.</p>}
          </div>
        )}
      </section>
    </main>
  );
}
