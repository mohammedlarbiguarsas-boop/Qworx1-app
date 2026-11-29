import { ArrowDownLeft, ArrowUpRight, BookOpen, Check, ChevronLeft, Copy, FileText, Link2, Megaphone, Minus, PackageOpen, Pencil, Plus, Search, Send, Trash2, Truck, Undo2, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { Link } from "@tanstack/react-router";
import { QRCodeSVG } from "qrcode.react";

import { Form } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { WesternNumericInput } from "@/components/WesternNumericInput";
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
import { WorkshopQrScanner } from "@/components/WorkshopQrScanner";

type SupplierDemoResult = {
  workshop: { id: string; name: string; publicCode: string };
  invoice: { invoiceNumber: string; totalAmount: string; paymentMode: string };
  supplierStock: Array<{ name: string; quantity: string }>;
  workshopStock: Array<{ name: string; quantity: string }>;
  debtAmount: string;
  workshopDebtAmount: string;
  transferLines: Array<{ name: string; unit: string; quantity: number }>;
};

type ProductDraft = {
  name: string;
  category: string;
  description: string;
  details: string;
  price: string;
  specialOfferPrice: string;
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
      : /bag|كيس/.test(value)
        ? "bag"
        : /liter|litre|لتر/.test(value)
          ? "liter"
          : /roll|لفة|رول/.test(value)
            ? "roll"
        : /kg|كغ|كيلو/.test(value)
          ? "kg"
          : "piece";
}

export function SupplierManagementPanel({
  business,
  initialTab = "products",
  initialInvoiceProductId,
  products,
  posts,
  cloudPosts,
  onPostsChange,
}: {
  business: Pick<BusinessProfile, "id">;
  initialTab?: "products" | "posts" | "workshops" | "invoices";
  initialInvoiceProductId?: string;
  products: Material[];
  posts: SupplierPost[];
  cloudPosts: NonNullable<QworxState["posts"]>;
  onPostsChange: (posts: SupplierPost[]) => void;
}) {
  const { t, dir } = useI18n();
  const { action } = useQworxState();
  const [tab, setTab] = useState<"products" | "posts" | "orders" | "ledger" | "invoices" | "payables" | "cash" | "workshops">(initialTab);
  const [productSearch, setProductSearch] = useState("");
  const [productCategory, setProductCategory] = useState("");
  const [invoiceProductSearch, setInvoiceProductSearch] = useState("");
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
  const linkedWorkshops = cloudState?.linkedWorkshops ?? [];
  const supplierPosts = cloudPosts.filter(
    (post) => post.workerId === business.id && post.authorRole === "supplier",
  );
  const [debtWorkshop, setDebtWorkshop] = useState("");
  const [debtAmount, setDebtAmount] = useState("");
  const [debtNote, setDebtNote] = useState("");
  const [debtDueDate, setDebtDueDate] = useState("");
  const [broadcastText, setBroadcastText] = useState("وصلت بضاعة جديدة — تفقدوا عروضنا الحصرية.");
  const [invoiceDescription, setInvoiceDescription] = useState("");
  const [invoiceDueDate, setInvoiceDueDate] = useState("");
  const [invoiceNumber, setInvoiceNumber] = useState("");
  const [invoiceWorkshopId, setInvoiceWorkshopId] = useState("");
  const [invoicePaymentMode, setInvoicePaymentMode] = useState<"cash" | "credit">("cash");
  const [invoiceLines, setInvoiceLines] = useState<Array<{ offerId: string; quantity: string }>>([
    { offerId: "", quantity: "1" },
  ]);
  const [invoiceRequestKey, setInvoiceRequestKey] = useState(() => crypto.randomUUID());
  const initializedInvoiceProduct = useRef(false);
  const [workshopCode, setWorkshopCode] = useState("");
  const [workshopPreview, setWorkshopPreview] = useState<{
    id: string;
    name: string;
    publicCode: string;
    city: string;
    linked: boolean;
  } | null>(null);
  const [workshopLinkNotice, setWorkshopLinkNotice] = useState("");
  const [supplierDemoResult, setSupplierDemoResult] = useState<SupplierDemoResult | null>(null);
  const [payableProvider, setPayableProvider] = useState("");
  const [payableNote, setPayableNote] = useState("");
  const [payableAmount, setPayableAmount] = useState("");
  const [payableDueDate, setPayableDueDate] = useState("");
  const [movementKind, setMovementKind] = useState<"income" | "expense">("income");
  const [movementAmount, setMovementAmount] = useState("");
  const [movementReason, setMovementReason] = useState("");
  const [settlementAmount, setSettlementAmount] = useState<Record<string, string>>({});
  const [orderPaymentModes, setOrderPaymentModes] = useState<Record<string, "cash" | "credit">>({});
  const [orderDueDates, setOrderDueDates] = useState<Record<string, string>>({});
  const invoicePreviewTotal = invoiceLines.reduce((total, line) => {
    const offer = supplierOffers.find((item) => item.id === line.offerId);
    return total + (offer ? Number(offer.unitPrice) * (Number(line.quantity) || 0) : 0);
  }, 0);
  const productCategories = [...new Set(products.map((product) => materialCategory(product, t as (key: never) => string)).filter(Boolean))];
  const visibleProducts = products.filter((product) => {
    const name = materialName(product, t as (key: never) => string).toLocaleLowerCase();
    const category = materialCategory(product, t as (key: never) => string);
    const query = productSearch.trim().toLocaleLowerCase();
    return (!productCategory || category === productCategory) &&
      (!query || `${name} ${category}`.toLocaleLowerCase().includes(query));
  });
  const visibleInvoiceOffers = supplierOffers.filter((offer) => {
    const query = invoiceProductSearch.trim().toLocaleLowerCase();
    return Number(offer.quantity) > 0 &&
      (!query ||
        `${offer.materialName} ${offer.category} ${offer.unit}`.toLocaleLowerCase().includes(query) ||
        invoiceLines.some((line) => line.offerId === offer.id));
  });

  useEffect(() => {
    if (initializedInvoiceProduct.current || !initialInvoiceProductId || !supplierOffers.length) return;
    const offer = supplierOffers.find((item) => item.productId === initialInvoiceProductId);
    if (!offer) return;
    initializedInvoiceProduct.current = true;
    setInvoiceLines([{ offerId: offer.id, quantity: "1" }]);
    setTab("invoices");
  }, [initialInvoiceProductId, supplierOffers]);

  const productForm = useForm<ProductDraft>({
    defaultValues: {
      name: "",
      category: "",
      description: "",
      details: "",
      price: "",
      specialOfferPrice: "",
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

  const addProductToInvoice = (productId: string) => {
    const offer = supplierOffers.find((item) => item.productId === productId);
    if (!offer) {
      setStorageError("احفظ المنتج بسعر ظاهر حتى تتم إضافته إلى الفاتورة.");
      return;
    }
    setInvoiceLines((lines) => {
      const existing = lines.find((line) => line.offerId === offer.id);
      if (existing) {
        return lines.map((line) =>
          line.offerId === offer.id
            ? { ...line, quantity: String((Number(line.quantity) || 0) + 1) }
            : line,
        );
      }
      const emptyLine = lines.findIndex((line) => !line.offerId);
      if (emptyLine >= 0) {
        return lines.map((line, index) =>
          index === emptyLine ? { offerId: offer.id, quantity: "1" } : line,
        );
      }
      return lines.length < 8
        ? [...lines, { offerId: offer.id, quantity: "1" }]
        : lines;
    });
    setTab("invoices");
    setStorageError("");
    setNotice(`تمت إضافة ${offer.materialName} إلى الفاتورة.`);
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
      specialOfferPrice: "",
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
      specialOfferPrice: product.specialOfferPrice == null ? "" : String(product.specialOfferPrice),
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
    const specialOfferPrice = values.specialOfferPrice.trim()
      ? Number(values.specialOfferPrice)
      : null;
    if (price !== undefined && (!Number.isFinite(price) || price < 0)) {
      setMediaError(t("supplier.invalidPrice"));
      return;
    }
    if (
      specialOfferPrice !== null &&
      (!Number.isFinite(specialOfferPrice) ||
        price === undefined ||
        values.priceHidden ||
        specialOfferPrice < 0 ||
        specialOfferPrice >= price)
    ) {
      setMediaError("سعر العرض يجب أن يكون أقل من السعر الأصلي.");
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
            specialOfferPrice,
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
            dueDate: debtDueDate || null,
          },
        },
      });
      setDebtAmount("");
      setDebtNote("");
      setDebtDueDate("");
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
    const items = invoiceLines
      .filter((line) => line.offerId && Number(line.quantity) > 0)
      .map((line) => ({ offerId: line.offerId, quantity: Number(line.quantity) }));
    if (!invoiceWorkshopId || !invoiceNumber.trim() || !items.length) {
      setStorageError("اختر الورشة وأدخل رقم الفاتورة وصنفاً واحداً على الأقل.");
      return;
    }
    if (invoicePaymentMode === "credit" && !invoiceDueDate) {
      setStorageError("حدد موعد السداد للفاتورة الآجلة.");
      return;
    }
    try {
      await cloudAction.mutateAsync({
        data: {
          action: "createSupplierInvoice",
          data: {
            workshopId: invoiceWorkshopId,
            invoiceNumber: invoiceNumber.trim(),
            idempotencyKey: invoiceRequestKey,
            description: invoiceDescription.trim(),
            paymentMode: invoicePaymentMode,
            dueDate: invoiceDueDate || null,
            items,
          },
        },
      });
      setInvoiceDescription("");
      setInvoiceDueDate("");
      setInvoiceNumber("");
      setInvoiceLines([{ offerId: "", quantity: "1" }]);
      setInvoiceRequestKey(crypto.randomUUID());
      setNotice("تم إتمام الفاتورة وتحديث مخزون الطرفين والدفاتر.");
      setStorageError("");
    } catch {
      setStorageError("تعذر إنشاء الفاتورة. تحقق من البيانات ثم أعد المحاولة.");
    }
  };

  const cancelInvoice = async (invoiceId: string, invoiceNumber: string) => {
    if (!window.confirm(
      `هل تريد إلغاء فاتورة ${invoiceNumber}؟ سيُعكس المخزون والقيود المالية المرتبطة بها، وتبقى الفاتورة محفوظة كسجل ملغى.`,
    )) return;
    setStorageError("");
    try {
      await cloudAction.mutateAsync({
        data: { action: "cancelSupplierInvoice", data: { invoiceId } },
      });
      setNotice(`تم إلغاء فاتورة ${invoiceNumber} وعكس أثرها على المخزون والدفاتر.`);
    } catch {
      setStorageError("تعذر إلغاء الفاتورة. تحقق من توفر الكمية في المخزون المرتبط ثم أعد المحاولة.");
    }
  };

  const clearDemoData = async () => {
    if (!window.confirm(
      "سيتم حذف ورشة الاختبار WRK-34-TEST وفواتيرها وقيودها التجريبية فقط، دون المساس بالورش الحقيقية. هل تتابع؟",
    )) return;
    setStorageError("");
    try {
      const response = await cloudAction.mutateAsync({
        data: { action: "clearSupplierDemoData", data: {} },
      });
      const result = response.result as { removedInvoices?: number } | undefined;
      setSupplierDemoResult(null);
      setNotice(`تم مسح بيانات الورشة التجريبية (${result?.removedInvoices ?? 0} فاتورة).`);
    } catch {
      setStorageError("تعذر مسح بيانات التجربة. لم تُحذف البيانات الحقيقية.");
    }
  };

  const previewWorkshopCode = async (code = workshopCode) => {
    setWorkshopLinkNotice("");
    setWorkshopPreview(null);
    try {
      const response = await cloudAction.mutateAsync({
        data: {
          action: "previewSupplierWorkshop",
          data: { workshopCode: code.trim() },
        },
      });
      const result = response.result as {
        workshop?: { id: string; name: string; publicCode: string; city: string };
        linked?: boolean;
      } | undefined;
      if (!result?.workshop) throw new Error("invalid workshop");
      setWorkshopPreview({ ...result.workshop, linked: result.linked === true });
      setWorkshopCode(result.workshop.publicCode);
    } catch {
      setWorkshopLinkNotice("لم نعثر على ورشة بهذا المعرّف. تحقق من الرمز وحاول مجدداً.");
    }
  };

  const linkWorkshop = async () => {
    if (!workshopPreview || workshopPreview.linked) return;
    try {
      const response = await cloudAction.mutateAsync({
        data: {
          action: "linkSupplierWorkshop",
          data: { workshopCode: workshopPreview.publicCode },
        },
      });
      const result = response.result as {
        workshop?: { id: string; name: string; publicCode: string; city: string };
        alreadyLinked?: boolean;
      } | undefined;
      if (!result?.workshop) throw new Error("link failed");
      setWorkshopPreview({ ...result.workshop, linked: true });
      setWorkshopLinkNotice(
        result.alreadyLinked ? "هذه الورشة مرتبطة مسبقاً." : "تم ربط الورشة وحفظها للمعاملات القادمة.",
      );
    } catch {
      setWorkshopLinkNotice("تعذر ربط الورشة. تحقق من الرمز والاتصال ثم أعد المحاولة.");
    }
  };

  const scanWorkshopCode = (value: string) => {
    setWorkshopCode(value);
    void previewWorkshopCode(value);
  };

  const runSupplierWorkshopDemo = async () => {
    setSupplierDemoResult(null);
    setWorkshopLinkNotice("");
    setStorageError("");
    try {
      const response = await cloudAction.mutateAsync({
        data: { action: "runSupplierWorkshopDemo", data: {} },
      });
      const result = response.result as SupplierDemoResult | undefined;
      if (
        !result?.workshop?.publicCode ||
        !result.invoice ||
        !result.supplierStock ||
        !result.workshopStock ||
        !result.transferLines
      ) {
        throw new Error("invalid demo response");
      }
      setSupplierDemoResult(result);
      setWorkshopCode(result.workshop.publicCode);
      setWorkshopLinkNotice("اكتملت تجربة الربط والتوريد. الفاتورة والمخزون والدين محفوظة في قاعدة البيانات.");
      setNotice("تم إنشاء وربط الورشة التجريبية وإتمام فاتورة آجل مرة واحدة.");
    } catch {
      setStorageError(
        "تعذر تشغيل بيانات الاختبار. هذه التجربة متاحة في بيئة التطوير فقط، وتأكد من تسجيل الدخول بحساب مورّد.",
      );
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
            onClick={() => setTab("workshops")}
            aria-pressed={tab === "workshops"}
            data-testid="tab-supplier-workshops"
            className={`shrink-0 rounded-xl px-3 py-2.5 text-[10px] font-bold ${tab === "workshops" ? "bg-card text-foreground shadow-sm" : "text-muted-foreground"}`}
          >
            الورشات المرتبطة ({linkedWorkshops.length})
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
                <div className="mt-3 flex items-center gap-2 rounded-xl border border-border bg-background px-3">
                  <Search className="size-4 shrink-0 text-muted-foreground" />
                  <Input
                    value={productSearch}
                    onChange={(event) => setProductSearch(event.target.value)}
                    placeholder="ابحث عن مادة أو فئة"
                    aria-label="ابحث في منتجات المتجر"
                    data-testid="input-supplier-product-search"
                    className="h-10 border-0 px-0 shadow-none focus-visible:ring-0"
                  />
                </div>
                {productCategories.length ? (
                  <div className="mt-2 flex gap-2 overflow-x-auto pb-1" aria-label="تصفية المنتجات حسب الفئة">
                    <button
                      type="button"
                      onClick={() => setProductCategory("")}
                      aria-pressed={!productCategory}
                      className={`shrink-0 rounded-full px-3 py-2 text-[10px] font-bold ${!productCategory ? "bg-foreground text-background" : "bg-surface text-muted-foreground"}`}
                    >
                      كل الفئات
                    </button>
                    {productCategories.map((category) => (
                      <button
                        key={category}
                        type="button"
                        onClick={() => setProductCategory(category)}
                        aria-pressed={productCategory === category}
                        className={`shrink-0 rounded-full px-3 py-2 text-[10px] font-bold ${productCategory === category ? "bg-foreground text-background" : "bg-surface text-muted-foreground"}`}
                      >
                        {category}
                      </button>
                    ))}
                  </div>
                ) : null}
                <div className="mt-3 space-y-2">
                  {visibleProducts.map((product) => {
                    const offer = supplierOffers.find((item) => item.productId === product.id);
                    return (
                    <div
                      key={product.id}
                      className="rounded-2xl border border-border bg-card p-3"
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <img
                          src={profileImageUrl(product.image)}
                          alt=""
                          className="size-14 shrink-0 rounded-xl bg-surface object-cover"
                          data-testid={`img-managed-product-${product.id}`}
                        />
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-[12px] font-bold">
                            {materialName(product, t as (key: never) => string)}
                          </p>
                          <p className="mt-0.5 truncate text-[10.5px] text-muted-foreground">
                            {materialCategory(product, t as (key: never) => string)} · {product.priceUnit || "وحدة غير محددة"}
                          </p>
                          <p className="mt-1 text-[10px] font-semibold">
                            {product.specialOfferPrice != null && product.price != null ? (
                              <>
                                <span className="me-1 text-muted-foreground line-through">
                                  {new Intl.NumberFormat("ar-DZ-u-nu-latn").format(product.price)} دج
                                </span>
                                <span className="text-primary">
                                  {new Intl.NumberFormat("ar-DZ-u-nu-latn").format(product.specialOfferPrice)} دج · عرض خاص
                                </span>
                              </>
                            ) : product.price != null ? (
                              `${new Intl.NumberFormat("ar-DZ-u-nu-latn").format(product.price)} دج`
                            ) : "السعر عند الطلب"}
                            {" · "}المخزون {Number(product.quantity ?? 0)}
                          </p>
                        </div>
                      </div>
                      <div className="mt-3 grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => addProductToInvoice(product.id)}
                          disabled={!offer}
                          title={!offer ? "احفظ المنتج بسعر ظاهر أولاً" : undefined}
                          data-testid={`button-add-product-to-invoice-${product.id}`}
                          className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-primary px-2 py-2.5 text-[10px] font-bold text-primary-foreground disabled:opacity-45"
                        >
                          <FileText className="size-3.5" />
                          أضف إلى الفاتورة
                        </button>
                        <button
                          type="button"
                          onClick={() => void publishOffer(product)}
                          title="نشر العرض للورش"
                          data-testid={`button-publish-offer-${product.id}`}
                          className="rounded-xl bg-surface px-2 py-2.5 text-[10px] font-bold"
                        >
                          نشر للورش
                        </button>
                        <button
                          type="button"
                          onClick={() => editProduct(product)}
                          aria-label={`${t("supplier.editProduct")}: ${materialName(product, t as (key: never) => string)}`}
                          data-testid={`button-edit-supplier-product-${product.id}`}
                          className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-border px-2 py-2 text-[10px] font-bold"
                        >
                          <Pencil className="size-3.5" /> تعديل
                        </button>
                        <button
                          type="button"
                          onClick={() => void deleteProduct(product.id)}
                          aria-label={`حذف ${materialName(product, t as (key: never) => string)}`}
                          data-testid={`button-delete-supplier-product-${product.id}`}
                          className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-border px-2 py-2 text-[10px] font-bold text-destructive"
                        >
                          <X className="size-3.5" /> حذف
                        </button>
                      </div>
                    </div>
                    );
                  })}
                  {!visibleProducts.length ? (
                    <div className="rounded-2xl border border-dashed border-border bg-surface px-5 py-7 text-center">
                      <PackageOpen className="mx-auto size-6 text-muted-foreground" />
                      <p className="mt-2 text-sm font-bold">{products.length ? "لا توجد نتائج مطابقة" : "متجرك جاهز لإضافة أول منتج"}</p>
                      <p className="mt-1 text-xs text-muted-foreground">{products.length ? "جرّب تغيير البحث أو الفئة." : "أضف صورة وسعراً وكمية ليظهر المنتج للورش."}</p>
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
                      <WesternNumericInput
                        type="number"
                        min="0"
                        step="1"
                        inputMode="decimal"
                        className="h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-base shadow-sm"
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
                    سعر العرض الخاص (اختياري)
                    <WesternNumericInput
                      type="number"
                      min="0"
                      step="1"
                      inputMode="decimal"
                      className="h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-base shadow-sm"
                      placeholder="أقل من السعر الأصلي"
                      data-testid="input-supplier-product-special-offer-price"
                      {...productForm.register("specialOfferPrice")}
                    />
                    <span className="text-[10px] font-normal text-muted-foreground">
                      يظهر السعر الأصلي مشطوباً، وتستخدم الفواتير سعر العرض تلقائياً.
                    </span>
                  </label>
                  <label className="grid gap-1.5 text-[11px] font-bold">
                    كمية المنتج في المخزن
                    <WesternNumericInput
                      type="number"
                      min="0"
                      step="1"
                      inputMode="numeric"
                      className="h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-base shadow-sm"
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
        ) : tab === "workshops" ? (
          <div className="mt-4 space-y-4" data-testid="section-supplier-linked-workshops">
            {import.meta.env.DEV ? <section
              className="space-y-3 rounded-2xl border border-amber-300 bg-amber-50/70 p-4"
              data-testid="section-supplier-workshop-demo"
            >
              <div>
                <h3 className="flex items-center gap-2 text-sm font-extrabold text-[#5B3A1E]">
                  <PackageOpen className="size-4" /> تجربة الربط والتوريد
                </h3>
                <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">
                  تنشئ ورشة اختبار بالرمز WRK-34-TEST ومواد موسومة كتجريبية، ثم تنفذ فاتورة آجل
                  عبر مسار المخزون والديون الحقيقي. يمكن مسح هذه البيانات دون التأثير على الورش الحقيقية.
                </p>
              </div>
              <button
                type="button"
                onClick={() => void runSupplierWorkshopDemo()}
                disabled={cloudAction.isPending}
                data-testid="button-run-supplier-workshop-demo"
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#5B3A1E] px-4 py-3 text-xs font-extrabold text-white disabled:opacity-50"
              >
                <Link2 className="size-4" />
                {cloudAction.isPending ? "جارٍ تجهيز التجربة…" : "تجهيز الورشة وتنفيذ فاتورة تجريبية"}
              </button>
              <button
                type="button"
                onClick={() => void clearDemoData()}
                disabled={cloudAction.isPending}
                data-testid="button-clear-supplier-demo-data"
                className="flex w-full items-center justify-center gap-2 rounded-xl border border-destructive/30 bg-white px-4 py-2.5 text-xs font-bold text-destructive disabled:opacity-50"
              >
                <Trash2 className="size-4" />
                مسح بيانات الورشة التجريبية وفواتيرها
              </button>
              {supplierDemoResult ? (
                <div className="space-y-3 rounded-xl border border-amber-200 bg-white p-3" data-testid="supplier-workshop-demo-result">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-xs font-extrabold">{supplierDemoResult.workshop.name}</p>
                      <p className="mt-1 text-[10px] text-muted-foreground" dir="ltr">
                        {supplierDemoResult.workshop.publicCode}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <QRCodeSVG
                        value={supplierDemoResult.workshop.publicCode}
                        size={64}
                        title="رمز QR للورشة التجريبية"
                        className="rounded bg-white p-1"
                      />
                      <Check className="size-5 text-primary" />
                    </div>
                  </div>
                  <p className="rounded-lg bg-surface px-3 py-2 text-[11px] font-bold">
                    تم الربط · فاتورة {supplierDemoResult.invoice.invoiceNumber} ·{" "}
                    {new Intl.NumberFormat("ar-DZ-u-nu-latn").format(Number(supplierDemoResult.invoice.totalAmount))} دج
                    · بالدين
                  </p>
                  <div className="space-y-2">
                    {supplierDemoResult.transferLines.map((line) => {
                      const supplierItem = supplierDemoResult.supplierStock.find(
                        (stock) => stock.name === line.name,
                      );
                      const workshopItem = supplierDemoResult.workshopStock.find(
                        (stock) => stock.name === line.name,
                      );
                      return (
                        <div key={line.name} className="rounded-lg bg-surface px-2.5 py-2 text-[10px]">
                          <p className="truncate font-semibold">{line.name}</p>
                          <p className="mt-1 leading-relaxed text-muted-foreground">
                            خُصم {line.quantity} {line.unit} للمورد · المتبقي{" "}
                            {supplierItem?.quantity ?? "—"}؛ زاد مخزون الورشة {line.quantity} · الرصيد{" "}
                            {workshopItem?.quantity ?? "—"}
                          </p>
                        </div>
                      );
                    })}
                  </div>
                  <p className="text-[11px] font-bold text-destructive">
                    دفتر المورد: {new Intl.NumberFormat("ar-DZ-u-nu-latn").format(Number(supplierDemoResult.debtAmount))} دج
                    {" · "}دفتر الورشة: {new Intl.NumberFormat("ar-DZ-u-nu-latn").format(Number(supplierDemoResult.workshopDebtAmount))} دج
                  </p>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setTab("invoices")}
                      className="flex-1 rounded-lg bg-surface px-3 py-2 text-[10px] font-bold"
                    >
                      عرض الفاتورة
                    </button>
                    <button
                      type="button"
                      onClick={() => setTab("ledger")}
                      className="flex-1 rounded-lg bg-surface px-3 py-2 text-[10px] font-bold"
                    >
                      عرض الدين
                    </button>
                  </div>
                </div>
              ) : null}
            </section> : null}
            <form
              onSubmit={(event) => {
                event.preventDefault();
                void previewWorkshopCode();
              }}
              className="space-y-3 rounded-2xl border border-border p-4"
            >
              <div>
                <h3 className="flex items-center gap-2 text-sm font-extrabold">
                  <Link2 className="size-4" /> ربط ورشة جديدة
                </h3>
                <p className="mt-1 text-[11px] text-muted-foreground">
                  أدخل معرّف الورشة أو امسح رمز QR الذي شاركه صاحبها.
                </p>
              </div>
              <Input
                value={workshopCode}
                onChange={(event) => setWorkshopCode(event.target.value.toUpperCase())}
                placeholder="مثال: WRK-1A2B3C4D5E"
                dir="ltr"
                maxLength={80}
                data-testid="input-workshop-public-code"
                required
              />
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="submit"
                  disabled={cloudAction.isPending}
                  className="rounded-xl bg-foreground px-4 py-2.5 text-xs font-bold text-background disabled:opacity-50"
                  data-testid="button-preview-workshop-code"
                >
                  {cloudAction.isPending ? "جارٍ التحقق…" : "التحقق من الورشة"}
                </button>
                <WorkshopQrScanner onScan={scanWorkshopCode} />
              </div>
              {workshopLinkNotice ? (
                <p role="status" className="text-[11px] text-muted-foreground">{workshopLinkNotice}</p>
              ) : null}
              {workshopPreview ? (
                <article className="rounded-xl bg-surface p-3" data-testid="card-workshop-link-preview">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-sm font-extrabold">{workshopPreview.name}</p>
                      <p className="mt-1 text-[11px] text-muted-foreground">
                        {workshopPreview.city || "الموقع غير محدد"} · {workshopPreview.publicCode}
                      </p>
                    </div>
                    {workshopPreview.linked ? <Check className="size-5 text-primary" /> : null}
                  </div>
                  {workshopPreview.linked ? (
                    <p className="mt-3 text-xs font-bold text-primary">الورشة مرتبطة مسبقاً.</p>
                  ) : (
                    <button
                      type="button"
                      disabled={cloudAction.isPending}
                      onClick={() => void linkWorkshop()}
                      className="mt-3 w-full rounded-xl bg-foreground py-2.5 text-xs font-bold text-background disabled:opacity-50"
                      data-testid="button-confirm-workshop-link"
                    >
                      تأكيد الربط
                    </button>
                  )}
                </article>
              ) : null}
            </form>

            <section className="space-y-2">
              <h3 className="text-sm font-extrabold">الورشات المرتبطة</h3>
              {linkedWorkshops.length ? linkedWorkshops.map((workshop) => (
                <article key={workshop.id} className="flex items-center justify-between gap-3 rounded-xl border border-border p-3">
                  <div className="min-w-0">
                    <p className="truncate text-xs font-bold">{workshop.name}</p>
                    <p className="mt-1 text-[10px] text-muted-foreground">
                      {workshop.publicCode || workshop.id} · {workshop.city || "الموقع غير محدد"}
                    </p>
                  </div>
                  {workshop.publicCode ? (
                    <button
                      type="button"
                      onClick={() => void navigator.clipboard.writeText(workshop.publicCode!)}
                      aria-label={`نسخ معرّف ${workshop.name}`}
                      className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-surface px-2.5 py-2 text-[10px] font-bold"
                    >
                      <Copy className="size-3.5" /> نسخ
                    </button>
                  ) : null}
                </article>
              )) : (
                <p className="rounded-xl bg-surface p-4 text-center text-xs text-muted-foreground">
                  لا توجد ورشات مرتبطة بعد.
                </p>
              )}
            </section>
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
                            : order.status === "cancelled"
                              ? "ملغاة"
                              : "تم الاستلام"}
                    </span>
                  </div>
                  <p className="mt-1 text-[10px] text-muted-foreground">
                    {order.workshopName} ·{" "}
                    {new Intl.NumberFormat("fr-DZ").format(Number(order.totalPrice))} دج
                  </p>
                  {(order.status === "preparing" || order.status === "pending" || order.status === "confirmed") && (
                    <div className="mt-3 space-y-2 rounded-xl bg-surface p-3">
                      <p className="text-[10px] font-bold">أكمل الفاتورة عند التسليم</p>
                      <select
                        value={orderPaymentModes[order.id] ?? "cash"}
                        onChange={(event) => setOrderPaymentModes((current) => ({
                          ...current,
                          [order.id]: event.target.value as "cash" | "credit",
                        }))}
                        className="h-9 w-full rounded-lg border border-border bg-background px-2 text-[10px]"
                        aria-label={`طريقة دفع طلبية ${order.materialName}`}
                      >
                        <option value="cash">نقداً</option>
                        <option value="credit">بالآجل</option>
                      </select>
                      {(orderPaymentModes[order.id] ?? "cash") === "credit" ? (
                        <Input
                          type="date"
                          value={orderDueDates[order.id] ?? ""}
                          onChange={(event) => setOrderDueDates((current) => ({
                            ...current,
                            [order.id]: event.target.value,
                          }))}
                          aria-label={`موعد سداد طلبية ${order.materialName}`}
                          required
                        />
                      ) : null}
                      <button
                        type="button"
                        disabled={cloudAction.isPending}
                        onClick={() => {
                          const paymentMode = orderPaymentModes[order.id] ?? "cash";
                          const dueDate = orderDueDates[order.id] ?? "";
                          if (paymentMode === "credit" && !dueDate) {
                            setStorageError("حدد موعد السداد قبل إتمام الفاتورة الآجلة.");
                            return;
                          }
                          void cloudAction
                            .mutateAsync({
                              data: {
                                action: "updatePurchaseOrderStatus",
                                data: { orderId: order.id, status: "delivered", paymentMode, dueDate },
                              },
                            })
                            .then(() => {
                              setNotice("تم التسليم وإنشاء الفاتورة وتحديث المخزون والدفاتر للطرفين.");
                              setStorageError("");
                            })
                            .catch(() => setStorageError("تعذر إتمام التسليم والفاتورة. تحقق من المخزون ورقم الطلب."));
                        }}
                        className="inline-flex w-full items-center justify-center gap-1 rounded-lg bg-foreground px-3 py-2.5 text-[10px] font-bold text-background"
                        data-testid={`button-deliver-order-${order.id}`}
                      >
                        <Truck className="size-3" />
                        إتمام التسليم والفاتورة
                      </button>
                    </div>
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
              {!linkedWorkshops.length ? (
                <button type="button" onClick={() => setTab("workshops")} className="w-full rounded-lg bg-surface py-2 text-[10px] font-bold">
                  اربط ورشة بالمعرّف أو رمز QR أولاً
                </button>
              ) : null}
              <div className="grid grid-cols-2 gap-2">
                <WesternNumericInput
                  type="number"
                  min="1"
                  value={debtAmount}
                  onChange={(event) => setDebtAmount(event.target.value)}
                  data-testid="input-supplier-debt-amount"
                  placeholder="المبلغ دج"
                  required
                  className="h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-base shadow-sm"
                />
                <Input
                  value={debtNote}
                  onChange={(event) => setDebtNote(event.target.value)}
                  maxLength={200}
                  data-testid="input-supplier-debt-note"
                  placeholder="ملاحظة"
                />
                <Input
                  type="date"
                  value={debtDueDate}
                  onChange={(event) => setDebtDueDate(event.target.value)}
                  aria-label="موعد سداد الدين"
                  data-testid="input-supplier-debt-due-date"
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
                      {debt.dueDate ? ` · الاستحقاق ${debt.dueDate}` : ""}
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
                <p className="mt-1 text-lg font-extrabold">{new Intl.NumberFormat("ar-DZ-u-nu-latn").format(Number(financeSummary?.totalIncome ?? 0))} دج</p>
              </div>
              <div className="rounded-2xl bg-surface p-4">
                <p className="text-[10px] text-muted-foreground">إجمالي المصروفات</p>
                <p className="mt-1 text-lg font-extrabold">{new Intl.NumberFormat("ar-DZ-u-nu-latn").format(Number(financeSummary?.totalExpenses ?? 0))} دج</p>
              </div>
            </section>
            <form onSubmit={(event) => void saveInvoice(event)} className="space-y-2 rounded-2xl border border-border p-4">
              <h3 className="flex items-center gap-2 text-sm font-extrabold"><FileText className="size-4" />فاتورة توريد جديدة</h3>
              <select
                value={invoiceWorkshopId}
                onChange={(event) => setInvoiceWorkshopId(event.target.value)}
                required
                data-testid="select-supplier-invoice-workshop"
                className="h-11 w-full rounded-xl border border-border bg-background px-3 text-xs"
              >
                <option value="">اختر الورشة المرتبطة</option>
                {linkedWorkshops.map((workshop) => (
                  <option key={workshop.id} value={workshop.id}>
                    {workshop.name} · {workshop.publicCode ?? ""}
                  </option>
                ))}
              </select>
              {!linkedWorkshops.length ? (
                <button type="button" onClick={() => setTab("workshops")} className="w-full rounded-xl bg-surface p-3 text-start text-[11px] font-semibold text-muted-foreground">
                  اربط ورشة عبر المعرّف أو QR قبل إنشاء الفاتورة.
                </button>
              ) : null}
              <Input
                value={invoiceNumber}
                onChange={(event) => setInvoiceNumber(event.target.value)}
                placeholder="رقم الفاتورة"
                maxLength={60}
                required
                data-testid="input-supplier-invoice-number"
              />
              <Input
                value={invoiceDescription}
                onChange={(event) => setInvoiceDescription(event.target.value)}
                placeholder="ملاحظة على الفاتورة (اختياري)"
                maxLength={300}
                data-testid="input-supplier-invoice-description"
              />
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-bold">المواد والكميات</p>
                  <button
                    type="button"
                    disabled={invoiceLines.length >= 8}
                    onClick={() => setInvoiceLines((lines) => [...lines, { offerId: "", quantity: "1" }])}
                    className="inline-flex items-center gap-1 rounded-lg bg-surface px-2.5 py-2 text-[10px] font-bold disabled:opacity-50"
                    data-testid="button-add-invoice-line"
                  >
                    <Plus className="size-3.5" /> إضافة مادة
                  </button>
                </div>
                  <div className="flex items-center gap-2 rounded-xl border border-border bg-background px-3">
                    <Search className="size-4 shrink-0 text-muted-foreground" />
                    <Input
                      value={invoiceProductSearch}
                      onChange={(event) => setInvoiceProductSearch(event.target.value)}
                      placeholder="ابحث واختر مادة من المخزون"
                      aria-label="ابحث عن مادة للفاتورة"
                      data-testid="input-supplier-invoice-product-search"
                      className="h-10 border-0 px-0 shadow-none focus-visible:ring-0"
                    />
                  </div>
                {invoiceLines.map((line, index) => (
                  <div key={`${index}-${line.offerId}`} className="space-y-1">
                  <div className="grid grid-cols-[minmax(0,1fr)_86px_34px] gap-1.5">
                    <select
                      value={line.offerId}
                      onChange={(event) => setInvoiceLines((lines) => lines.map((item, itemIndex) =>
                        itemIndex === index ? { ...item, offerId: event.target.value } : item,
                      ))}
                      required
                      aria-label={`المادة في السطر ${index + 1}`}
                      className="h-10 min-w-0 rounded-xl border border-border bg-background px-2 text-[10px]"
                      data-testid={`select-supplier-invoice-offer-${index}`}
                    >
                      <option value="">اختر مادة متاحة</option>
                      {visibleInvoiceOffers.map((offer) => (
                        <option
                          key={offer.id}
                          value={offer.id}
                          disabled={invoiceLines.some((other, otherIndex) =>
                            otherIndex !== index && other.offerId === offer.id,
                          )}
                        >
                          {offer.materialName} · {new Intl.NumberFormat("ar-DZ-u-nu-latn").format(Number(offer.unitPrice))} دج / {offer.unit}
                          {(() => {
                            const product = products.find((item) => item.id === offer.productId);
                            return product?.specialOfferPrice != null ? " · عرض خاص" : "";
                          })()}
                        </option>
                      ))}
                    </select>
                    <WesternNumericInput
                      type="number"
                      min="0.01"
                      step="0.01"
                      value={line.quantity}
                      onChange={(event) => setInvoiceLines((lines) => lines.map((item, itemIndex) =>
                        itemIndex === index ? { ...item, quantity: event.target.value } : item,
                      ))}
                      aria-label={`الكمية في السطر ${index + 1}`}
                      data-testid={`input-supplier-invoice-quantity-${index}`}
                      required
                      className="h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-base shadow-sm"
                    />
                    <button
                      type="button"
                      disabled={invoiceLines.length <= 1}
                      onClick={() => setInvoiceLines((lines) => lines.filter((_, itemIndex) => itemIndex !== index))}
                      aria-label={`حذف السطر ${index + 1}`}
                      className="flex items-center justify-center rounded-lg bg-surface text-muted-foreground disabled:opacity-30"
                    >
                      <X className="size-4" />
                    </button>
                  </div>
                  {line.offerId ? (() => {
                    const offer = supplierOffers.find((item) => item.id === line.offerId);
                    return offer ? (
                      <p className="pe-1 text-[10px] text-muted-foreground">
                        {offer.unit} · {new Intl.NumberFormat("ar-DZ-u-nu-latn").format(Number(offer.unitPrice) * (Number(line.quantity) || 0))} دج
                      </p>
                    ) : null;
                  })() : null}
                  </div>
                ))}
              </div>
              <div className="grid grid-cols-2 gap-2">
                <label className="text-[10px] font-semibold text-muted-foreground">
                  طريقة الدفع
                  <select
                    value={invoicePaymentMode}
                    onChange={(event) => setInvoicePaymentMode(event.target.value as "cash" | "credit")}
                    className="mt-1 h-10 w-full rounded-xl border border-border bg-background px-2 text-xs text-foreground"
                    data-testid="select-supplier-invoice-payment-mode"
                  >
                    <option value="cash">نقداً</option>
                    <option value="credit">بالآجل</option>
                  </select>
                </label>
                {invoicePaymentMode === "credit" ? (
                  <label className="text-[10px] font-semibold text-muted-foreground">
                    موعد السداد
                    <Input
                      type="date"
                      value={invoiceDueDate}
                      onChange={(event) => setInvoiceDueDate(event.target.value)}
                      required
                      data-testid="input-supplier-invoice-due-date"
                      className="mt-1"
                    />
                  </label>
                ) : null}
              </div>
              <p className="rounded-xl bg-surface px-3 py-2 text-xs font-bold">
                الإجمالي المحسوب: {new Intl.NumberFormat("ar-DZ-u-nu-latn", { maximumFractionDigits: 2 }).format(invoicePreviewTotal)} دج
              </p>
              <button type="submit" disabled={cloudAction.isPending || !linkedWorkshops.length} data-testid="button-create-supplier-invoice" className="w-full rounded-xl bg-foreground py-3 text-xs font-bold text-background disabled:opacity-50">
                {cloudAction.isPending ? "جارٍ إتمام التوريد…" : "تأكيد الفاتورة وتحديث المخزون"}
              </button>
            </form>
            <div className="space-y-2">
              {supplierInvoices.length ? supplierInvoices.map((invoice) => {
                const remaining = Math.max(0, Number(invoice.totalAmount) - Number(invoice.paidAmount));
                const cancelled = invoice.status === "cancelled";
                return <article key={invoice.id} className={`rounded-2xl border border-border p-4 ${cancelled ? "opacity-75" : ""}`} data-testid={`card-supplier-invoice-${invoice.id}`}>
                  <div className="flex justify-between gap-3">
                    <div><p className="text-sm font-extrabold">فاتورة {invoice.invoiceNumber || invoice.id.slice(0, 8)}</p><p className="mt-1 text-xs text-muted-foreground">{invoice.customerName} · {invoice.description}</p></div>
                    <span className="shrink-0 text-sm font-extrabold">{new Intl.NumberFormat("ar-DZ-u-nu-latn").format(Number(invoice.totalAmount))} دج</span>
                  </div>
                  <p className="mt-2 text-[11px] text-muted-foreground">
                    {invoice.workshopId ? "توريد لورشة" : "فاتورة عامة"} · {invoice.paymentMode === "credit" ? "بالآجل" : "نقداً"}
                    {" · "}مدفوع {new Intl.NumberFormat("ar-DZ-u-nu-latn").format(Number(invoice.paidAmount))} دج · متبقٍ {new Intl.NumberFormat("ar-DZ-u-nu-latn").format(remaining)} دج
                    {invoice.dueDate ? ` · الاستحقاق ${invoice.dueDate}` : ""}
                  </p>
                  {cancelled ? (
                    <p className="mt-2 inline-flex items-center gap-1.5 rounded-lg bg-destructive/10 px-2.5 py-1.5 text-[10px] font-bold text-destructive" data-testid={`label-invoice-cancelled-${invoice.id}`}>
                      <Undo2 className="size-3.5" /> ملغاة · تم عكس المخزون والقيود
                    </p>
                  ) : null}
                  {(cloudState?.supplierInvoiceItems ?? []).filter((item) => item.invoiceId === invoice.id).length ? (
                    <ul className="mt-2 space-y-1 text-[10px] text-muted-foreground">
                      {(cloudState?.supplierInvoiceItems ?? []).filter((item) => item.invoiceId === invoice.id).map((item) => (
                        <li key={item.id}>{item.materialName} · {item.quantity} {item.unit} · {new Intl.NumberFormat("ar-DZ-u-nu-latn").format(Number(item.totalAmount))} دج</li>
                      ))}
                    </ul>
                  ) : null}
                  {!cancelled && remaining > 0 ? <div className="mt-3 flex gap-2">
                    <WesternNumericInput type="number" min="1" max={remaining} value={settlementAmount[invoice.id] ?? ""} onChange={(event) => setSettlementAmount((value) => ({ ...value, [invoice.id]: event.target.value }))} placeholder="مبلغ الدفعة" aria-label={`مبلغ دفعة الفاتورة ${invoice.invoiceNumber || invoice.id.slice(0, 8)}`} data-testid={`input-invoice-payment-${invoice.id}`} className="h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-base shadow-sm" />
                    <button type="button" disabled={cloudAction.isPending} onClick={() => void payInvoice(invoice.id)} data-testid={`button-record-invoice-payment-${invoice.id}`} className="shrink-0 rounded-xl bg-surface px-4 text-xs font-bold">تسجيل دفعة</button>
                  </div> : !cancelled ? <p className="mt-2 text-xs font-bold text-primary">مسددة بالكامل</p> : null}
                  {invoice.workshopId && !cancelled ? (
                    <button
                      type="button"
                      disabled={cloudAction.isPending}
                      onClick={() => void cancelInvoice(invoice.id, invoice.invoiceNumber || invoice.id.slice(0, 8))}
                      data-testid={`button-cancel-supplier-invoice-${invoice.id}`}
                      className="mt-3 inline-flex items-center gap-2 rounded-lg border border-destructive/25 px-3 py-2 text-[10px] font-bold text-destructive disabled:opacity-50"
                    >
                      <Undo2 className="size-3.5" /> إلغاء الفاتورة وعكسها
                    </button>
                  ) : null}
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
                <WesternNumericInput type="number" min="1" value={payableAmount} onChange={(event) => setPayableAmount(event.target.value)} placeholder="المبلغ بالدينار" required data-testid="input-supplier-payable-amount" className="h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-base shadow-sm" />
                <Input type="date" value={payableDueDate} onChange={(event) => setPayableDueDate(event.target.value)} aria-label="تاريخ الاستحقاق" data-testid="input-supplier-payable-due-date" />
              </div>
              <button type="submit" disabled={cloudAction.isPending} data-testid="button-create-supplier-payable" className="w-full rounded-xl bg-foreground py-3 text-xs font-bold text-background disabled:opacity-50">حفظ المستحق</button>
            </form>
            {supplierPayables.length ? supplierPayables.map((payable) => {
              const remaining = Math.max(0, Number(payable.amount) - Number(payable.paidAmount));
              return <article key={payable.id} className="rounded-2xl border border-border p-4" data-testid={`card-supplier-payable-${payable.id}`}>
                <div className="flex items-start justify-between gap-3"><div><p className="text-sm font-extrabold">{payable.providerName}</p>{payable.note ? <p className="mt-1 text-xs text-muted-foreground">{payable.note}</p> : null}</div><strong className="text-sm">{new Intl.NumberFormat("ar-DZ-u-nu-latn").format(remaining)} دج</strong></div>
                <p className="mt-2 text-[11px] text-muted-foreground">الأصل {new Intl.NumberFormat("ar-DZ-u-nu-latn").format(Number(payable.amount))} دج · مدفوع {new Intl.NumberFormat("ar-DZ-u-nu-latn").format(Number(payable.paidAmount))} دج{payable.dueDate ? ` · الاستحقاق ${payable.dueDate}` : ""}</p>
                {remaining > 0 ? <div className="mt-3 flex gap-2"><WesternNumericInput type="number" min="1" max={remaining} value={settlementAmount[payable.id] ?? ""} onChange={(event) => setSettlementAmount((value) => ({ ...value, [payable.id]: event.target.value }))} placeholder="مبلغ السداد" aria-label={`مبلغ سداد ${payable.providerName}`} data-testid={`input-payable-settlement-${payable.id}`} className="h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-base shadow-sm" /><button type="button" disabled={cloudAction.isPending} onClick={() => void settlePayable(payable.id)} data-testid={`button-settle-supplier-payable-${payable.id}`} className="shrink-0 rounded-xl bg-surface px-4 text-xs font-bold">تسجيل السداد</button></div> : <p className="mt-2 text-xs font-bold text-primary">مسدد بالكامل</p>}
              </article>;
            }) : <p className="rounded-2xl border border-dashed border-border p-6 text-center text-sm text-muted-foreground">لا توجد مستحقات للمزوّدين مسجلة.</p>}
          </div>
        ) : (
          <div className="mt-4 space-y-4">
            <section className="grid grid-cols-2 gap-2">
              <div className="rounded-2xl bg-surface p-3"><p className="text-[10px] text-muted-foreground">إجمالي الدخل</p><p className="mt-1 text-sm font-extrabold">{new Intl.NumberFormat("ar-DZ-u-nu-latn").format(Number(financeSummary?.totalIncome ?? 0))} دج</p></div>
              <div className="rounded-2xl bg-surface p-3"><p className="text-[10px] text-muted-foreground">إجمالي المصروفات</p><p className="mt-1 text-sm font-extrabold">{new Intl.NumberFormat("ar-DZ-u-nu-latn").format(Number(financeSummary?.totalExpenses ?? 0))} دج</p></div>
              <div className="col-span-2 rounded-2xl bg-foreground p-3 text-background"><p className="text-[10px] opacity-75">الرصيد الصافي</p><p className="mt-1 text-sm font-extrabold">{new Intl.NumberFormat("ar-DZ-u-nu-latn").format(Number(financeSummary?.balance ?? 0))} دج</p></div>
            </section>
            <form onSubmit={(event) => void saveMovement(event)} className="space-y-2 rounded-2xl border border-border p-4">
              <h3 className="text-sm font-extrabold">تسجيل حركة نقدية</h3>
              <div className="grid grid-cols-2 gap-2">
                <button type="button" onClick={() => setMovementKind("income")} aria-pressed={movementKind === "income"} className={`flex items-center justify-center gap-2 rounded-xl py-2.5 text-xs font-bold ${movementKind === "income" ? "bg-foreground text-background" : "bg-surface"}`}><ArrowDownLeft className="size-4" />دخل</button>
                <button type="button" onClick={() => setMovementKind("expense")} aria-pressed={movementKind === "expense"} className={`flex items-center justify-center gap-2 rounded-xl py-2.5 text-xs font-bold ${movementKind === "expense" ? "bg-foreground text-background" : "bg-surface"}`}><ArrowUpRight className="size-4" />مصروف</button>
              </div>
              <WesternNumericInput type="number" min="1" value={movementAmount} onChange={(event) => setMovementAmount(event.target.value)} placeholder="المبلغ بالدينار" required data-testid="input-supplier-movement-amount" className="h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-base shadow-sm" />
              <Input value={movementReason} onChange={(event) => setMovementReason(event.target.value)} placeholder="سبب الحركة" maxLength={200} required data-testid="input-supplier-movement-reason" />
              <button type="submit" disabled={cloudAction.isPending} data-testid="button-create-supplier-money-movement" className="w-full rounded-xl bg-foreground py-3 text-xs font-bold text-background disabled:opacity-50">حفظ الحركة</button>
            </form>
            {supplierMoneyMovements.length ? supplierMoneyMovements.map((movement) => <article key={movement.id} className="flex items-center justify-between gap-3 rounded-2xl border border-border p-4" data-testid={`row-supplier-money-movement-${movement.id}`}>
              <div className="flex items-center gap-3"><span className={`flex size-9 items-center justify-center rounded-xl ${movement.kind === "income" ? "bg-primary/10 text-primary" : "bg-destructive/10 text-destructive"}`}>{movement.kind === "income" ? <ArrowDownLeft className="size-4" /> : <ArrowUpRight className="size-4" />}</span><div><p className="text-xs font-bold">{movement.reason}</p><p className="mt-1 text-[10px] text-muted-foreground">{new Date(movement.createdAt).toLocaleDateString("ar-DZ-u-nu-latn")}</p></div></div>
              <strong className={`shrink-0 text-sm ${movement.kind === "income" ? "text-primary" : "text-destructive"}`}>{movement.kind === "expense" ? "−" : "+"}{new Intl.NumberFormat("ar-DZ-u-nu-latn").format(Number(movement.amount))} دج</strong>
            </article>) : <p className="rounded-2xl border border-dashed border-border p-6 text-center text-sm text-muted-foreground">لم تسجل حركات نقدية بعد.</p>}
          </div>
        )}
      </section>
    </main>
  );
}
