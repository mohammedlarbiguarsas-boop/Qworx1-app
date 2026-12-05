import {
  getGetQworxNotificationsQueryKey,
  useGetQworxNotifications,
  getGetQworxStateQueryKey,
  useGetQworxState,
  useQworxAction,
} from "@workspace/api-client-react";
import { useUser } from "@clerk/react";
import { useQueryClient } from "@tanstack/react-query";
import { useProfession } from "@/lib/profession";

export type QworxProfile = {
  id: string;
  role: string;
  name: string;
  bio: string;
  city: string;
  phone: string;
  avatarUrl: string;
  coverUrl: string;
  specialties: string[];
  socialLinks?: Record<string, string>;
  storeName: string;
  supplierCategory: "fabric" | "foam" | "wood" | "accessories" | "general";
  supplierPaymentTerms: Array<"cash" | "credit" | "deposit">;
  supplierDeliveryAvailable: boolean;
  supplierDeliveryDetails: string;
  profileDetails?: QworxProfileDetails;
};

export type QworxProfileWork = {
  id: string;
  title: string;
  category: string;
  mediaUrl: string;
  createdAt: string;
  description?: string;
  dimensions?: string;
  suitableFabric?: string;
  availableColors?: string[];
};

export type QworxProfileDetails = {
  onboardingStage?: "profile" | "models" | "complete";
  availability?: "available" | "busy" | "unavailable";
  vehicleType?: string;
  loadCapacity?: string;
  regularRoutes?: string[];
  coverageWilayas?: string[];
  transportDirections?: Array<"east" | "west" | "north" | "south">;
  transportServices?: Array<"daily" | "weekly">;
  transportDays?: string[];
  showroomCategories?: string[];
  experienceYears?: string;
  publicWorks?: QworxProfileWork[];
};

export type QworxTransportTrip = {
  id: string;
  requesterRole: string;
  requesterName: string;
  transporterId: string | null;
  requestType: "daily" | "weekly";
  originWilaya: string;
  destinationWilaya: string;
  direction: "east" | "west" | "north" | "south" | string;
  scheduledDay: string;
  scheduledDate: string | null;
  itemDescription: string;
  quantity: number;
  payer: "requester" | "receiver" | "supplier" | "workshop";
  agreedAmount: number;
  collectionMethod: "flexible" | "cash" | "cashAtDelivery" | "debt" | "none";
  collectionStatus: "pending" | "cash_collected" | "debt" | "not_applicable";
  status: "available" | "requested" | "accepted" | "ready" | "pickedUp" | "delivered" | "cancelled";
  requester?: { id: string; name: string; avatarUrl?: string; city?: string };
  transporter?: { id: string; name: string; avatarUrl?: string; city?: string };
  requesterPhone?: string;
  events?: Array<{
    id: string;
    actorName: string;
    status: string;
    note: string;
    createdAt: string;
  }>;
  createdAt: string;
  deliveredAt?: string | null;
};

export type QworxTask = {
  id: string;
  batchId?: string | null;
  workshopId?: string;
  title: string;
  stage: string;
  workerId: string | null;
  status: string;
  payDzd?: number;
  workMode?: "market" | "assigned" | "self_report" | "owner_record" | string;
  pricingBasis?: "unit" | "order" | "manual" | string;
  unitNumber?: number;
  unitCount?: number;
  workshopOrderId?: string | null;
  workshopModelId?: string | null;
  bookedFor?: string | null;
  completedAt?: string | null;
  settledAt?: string | null;
  payrollPeriod?: { key: string; start: string; end: string; period: string } | null;
  orderSummary?: {
    salonName: string;
    typeName: string;
    dimensions: string;
    priority: "normal" | "urgent";
    waitingForStage?: string;
  };
};

export type QworxWorkshopStage = {
  key: string;
  label: string;
  position: number;
  active: boolean;
  workMode: "market" | "assigned" | "self_report" | "owner_record";
};

export const defaultWorkshopStages: QworxWorkshopStage[] = [
  { key: "carcass", label: "الهيكل", position: 0, active: true, workMode: "market" },
  { key: "foam", label: "الإسفنج", position: 1, active: true, workMode: "market" },
  { key: "upholstery", label: "التنجيد", position: 2, active: true, workMode: "market" },
  { key: "assembly", label: "التركيب", position: 3, active: true, workMode: "market" },
  { key: "ready", label: "الإنجاز", position: 4, active: true, workMode: "market" },
];

export type QworxWorkshopSettings = {
  workshopId: string;
  stages: QworxWorkshopStage[];
  payrollPeriod: "weekly" | "biweekly" | "monthly";
  payrollStartDay: number;
  updatedAt?: string;
};

export type QworxStagePrice = {
  workshopId?: string;
  modelId?: string;
  stageKey: string;
  basis: "unit" | "order" | "manual";
  priceDzd: number;
};

export type QworxWorkshopOrder = {
  id: string;
  workshopId: string;
  workshopName: string;
  title: string;
  customerName?: string;
  customerPhone?: string;
  customerAddress?: string;
  totalAmount?: string;
  depositAmount?: string;
  workshopModelId?: string | null;
  modelName?: string;
  shape?: string;
  dimensions?: string;
  trackingToken?: string | null;
  specialty: string;
  notes: string;
  deliveryDate: string | null;
  priority: "normal" | "urgent";
  stageKeys?: string[];
  assignmentMode: "open" | "direct";
  status: "available" | "reserved" | "inProgress" | "completed" | "cancelled" | "closed";
  workerId: string | null;
  quantity: string;
  productUnit: string;
  producedQuantity: string | null;
  materials: Array<{
    inventoryItemId: string | null;
    itemName: string;
    category: string;
    unit: string;
    quantity: string;
    availableQuantity?: string | null;
    deducted: boolean;
  }>;
  events: Array<{
    id: string;
    actorId: string;
    actorName: string;
    status: string;
    note: string;
    createdAt: string;
  }>;
  createdAt: string;
  updatedAt: string;
};

export type QworxShowroomInventoryItem = {
  id: string;
  showroomId: string;
  name: string;
  model: string;
  suitableFabric: string;
  availableColors: string[];
  quantity: string;
  unit: string;
  costPrice: string;
  salePrice: string;
  mediaUrl: string | null;
};

export type QworxShowroomOrder = {
  id: string;
  showroomId: string;
  type: "purchase" | "sale";
  status: "preparing" | "inTransit" | "received" | "completed";
  inventoryItemId: string | null;
  counterpartyId: string | null;
  counterpartyName: string;
  title: string;
  quantity: string;
  totalAmount: string;
  paidAmount: string;
  note: string;
  createdAt: string;
  receivedAt: string | null;
};

export type QworxShowroomMoneyMovement = {
  id: string;
  showroomId: string;
  orderId: string | null;
  kind: "income" | "expense";
  amount: string;
  reason: string;
  createdAt: string;
};

export type QworxShowroomDebt = {
  id: string;
  showroomId: string;
  orderId: string | null;
  counterpartyId: string | null;
  counterpartyName: string;
  direction: "receivable" | "payable";
  amount: string;
  paidAmount: string;
  note: string;
  createdAt: string;
};

export function inventoryUnitLabel(unit: string) {
  const labels: Record<string, string> = {
    meter: "متر",
    board: "لوح",
    box: "علبة",
    piece: "قطعة",
    kg: "كغ",
    bag: "كيس",
    liter: "لتر",
    roll: "لفة",
  };
  return labels[unit] ?? unit;
}

export type QworxInventoryItem = {
  id: string;
  name: string;
  category: string;
  quantity: string;
  unit: string;
  minimumQuantity: string;
};

export type QworxSupplierOffer = {
  id: string;
  supplierId: string;
  productId: string | null;
  supplierName: string;
  materialName: string;
  category: string;
  unit: string;
  unitPrice: string;
  quantity: string;
};

export type QworxSupplierProduct = {
  id: string;
  supplierId: string;
  name: string;
  category: string;
  mediaUrl: string;
  description: string;
  details: string;
  unitPrice: string | null;
  specialOfferPrice: string | null;
  priceUnit: string;
  priceHidden: boolean;
  quantity: string;
  availability: "inStock" | "limited" | "onOrder";
  createdAt: string;
  updatedAt: string;
};

export type QworxSupplierDebt = {
  id: string;
  workshopId: string;
  workshopName: string;
  invoiceId?: string | null;
  workshopDebtId?: string | null;
  amount: string;
  paidAmount: string;
  note: string;
  dueDate?: string | null;
  createdAt: string;
};

export type QworxSupplierInvoice = {
  id: string;
  workshopId?: string | null;
  purchaseOrderId?: string | null;
  status?: "completed" | "cancelled";
  cancelledAt?: string | null;
  invoiceNumber: string;
  customerName: string;
  description: string;
  totalAmount: string;
  paidAmount: string;
  paymentMode?: "cash" | "credit";
  dueDate: string | null;
  createdAt: string;
};

export type QworxSupplierInvoiceItem = {
  id: string;
  invoiceId: string;
  offerId: string | null;
  productId: string | null;
  materialName: string;
  category: string;
  unit: string;
  quantity: string;
  unitPrice: string;
  totalAmount: string;
  createdAt: string;
};

export type QworxLinkedWorkshop = {
  id: string;
  name: string;
  publicCode: string | null;
  city: string;
  linkedAt?: string;
};

export type QworxLinkedSupplier = {
  id: string;
  name: string;
  city: string;
  avatarUrl: string;
  linkedAt: string;
};

export type QworxSupplierPayable = {
  id: string;
  providerName: string;
  amount: string;
  paidAmount: string;
  note: string;
  dueDate: string | null;
  createdAt: string;
};

export type QworxSupplierMoneyMovement = {
  id: string;
  kind: "income" | "expense";
  amount: string;
  reason: string;
  referenceType: string;
  referenceId: string | null;
  createdAt: string;
};

export type QworxSupplierFinanceSummary = {
  totalIncome: string;
  totalExpenses: string;
  balance: string;
};

export type QworxWorkshopDebt = {
  id: string;
  workshopId: string;
  counterpartyName: string;
  counterpartyType: "supplier" | "customer" | "worker";
  direction: "payable" | "receivable";
  supplierDebtId?: string | null;
  invoiceId?: string | null;
  amount: string;
  paidAmount: string;
  dueDate: string;
  lastReminderDate: string | null;
  note: string;
  createdAt: string;
};

export type QworxWorkshopSale = {
  id: string;
  workshopId: string;
  buyerName: string;
  productType: string;
  totalAmount: string;
  paidAmount: string;
  paymentStatus: "paid" | "deposit" | "credit";
  saleDate: string;
  note: string;
  createdAt: string;
};

export type QworxWorkshopMoneyMovement = {
  id: string;
  workshopId: string;
  kind: "income" | "expense";
  amount: string;
  reason: string;
  movementDate: string;
  sourceType: string;
  sourceId: string | null;
  createdAt: string;
};

export type QworxFinanceSummary = {
  totalIncome: string;
  totalExpenses: string;
  balance: string;
  outstandingPayable: string;
  outstandingReceivable: string;
};

export type QworxWorkshopModel = {
  id: string;
  workshopId: string;
  salonId?: string | null;
  salonName?: string | null;
  variantName?: string | null;
  name: string | null;
  type: string;
  typeLabel: string;
  category: string;
  sofaType: string;
  standardLengthCm: number | null;
  standardWidthCm: number | null;
  seatCount: number | null;
  woodQuantity: string;
  fabricQuantity: string;
  foamQuantity: string;
  glueQuantity: string;
  agrafesQuantity: string;
  laborCost: string;
  salePrice?: string | null;
  components?: Array<{
    id: string;
    name: string;
    defaultQuantity: number;
    length: number | null;
    lengthUnit: "cm" | "meter";
    laborCost: number;
    materialUse: Array<{
      materialKey: string;
      label?: string;
      quantity: number;
      unit: string;
      scaleWithLength?: boolean;
      unitCost?: number;
      inventoryItemId?: string | null;
    }>;
  }>;
  materialItems?: Array<{ id: string; modelId: string; materialId: string; quantity: string }>;
  createdAt: string;
  updatedAt: string;
};

export type QworxSewingModel = {
  id: string;
  workshopId: string;
  workshopName?: string;
  name: string;
  shape: string;
  dimensions: string;
  fabricLengthMeters: string;
  requiresPadding: boolean;
  createdAt: string;
  updatedAt: string;
};

export type QworxSewingOrder = {
  id: string;
  workshopId: string;
  workshopName: string;
  partnerWorkshopId: string | null;
  modelId: string | null;
  title: string;
  modelName: string;
  shape: string;
  dimensions: string;
  quantity: string;
  fabricLengthMeters: string;
  requiresPadding: boolean;
  notes: string;
  deliveryDate: string | null;
  currentStage: "cutting" | "padding" | "sewing" | "completed";
  status: "awaitingAcceptance" | "awaitingFabric" | "available" | "reserved" | "completed";
  workerId: string | null;
  receivedAt: string | null;
  receivedBy: string | null;
  receivedFabricLengthMeters: string | null;
  createdAt: string;
  updatedAt: string;
  steps: Array<{
    id: string;
    stage: string;
    workerId: string | null;
    workerName: string | null;
    status: string;
    completedAt: string | null;
  }>;
};

export type QworxSewingWeeklyEntry = {
  id: string;
  workshopId: string;
  orderId: string;
  workerId: string;
  workerName: string;
  stage: string;
  quantity: string;
  workDate: string;
  orderTitle: string;
};

export type QworxWorkshopMaterialCost = {
  id: string;
  workshopId: string;
  materialKey: string;
  label: string;
  unit: string;
  unitCost: string;
  inventoryItemId: string | null;
  updatedAt: string;
};

export type QworxWorkshopSalon = {
  id: string;
  workshopId: string;
  name: string;
  createdAt: string;
  updatedAt: string;
};

export type QworxPurchaseOrder = {
  id: string;
  offerId: string | null;
  supplierName: string;
  materialName: string;
  quantity: string;
  totalPrice: string;
  commissionAmount: string;
  status: string;
  itemId: string | null;
  workshopName?: string;
};

export type QworxInventoryMovement = {
  id: string;
  itemId: string;
  kind: string;
  quantity: string;
  note: string;
  referenceType?: string;
  referenceId?: string | null;
  createdAt: string;
};

export type QworxDirectoryProfile = {
  id: string;
  role: string;
  name: string;
  city: string;
  bio: string;
  avatarUrl: string;
};

export type QworxStory = {
  id: string;
  authorId: string;
  authorName: string;
  authorRole: string;
  authorAvatarUrl: string;
  caption: string;
  mediaUrl: string;
  mediaType: "photo" | "video";
  visibility?: "public" | "private";
  viewCount?: number;
  createdAt: string;
  expiresAt: string;
};

export type QworxState = {
  profile?: QworxProfile | null;
  transporterCode?: string | null;
  transportTrips?: QworxTransportTrip[];
  workshop?: { id: string; name: string; publicCode?: string | null } | null;
  linkedWorkshops?: QworxLinkedWorkshop[];
  linkedSuppliers?: QworxLinkedSupplier[];
  relations?: Array<{
    profile?: QworxProfile;
    workshop?: { id: string; name: string; city?: string };
    membership: {
      joinedAt: string;
      workshopRoles?: string[];
      sewingRoles?: string[];
      canConfirmSewingReceipt?: boolean;
    };
  }>;
  tasks?: QworxTask[];
  availableTasks?: QworxTask[];
  workshopOrders?: QworxWorkshopOrder[];
  sewingModels?: QworxSewingModel[];
  sewingOrders?: QworxSewingOrder[];
  sewingWeeklyEntries?: QworxSewingWeeklyEntry[];
  sewingPartners?: Array<{
    workshopId: string;
    name: string;
    publicCode: string | null;
    city: string;
    linkedAt: string;
  }>;
  activeWorkCounts?: Array<{
    workshopId: string;
    workshopName: string;
    workerId: string;
    workerName: string;
    count: number;
  }>;
  applications?: Array<{ id: string; opportunityId: string; status: string }>;
  posts?: Array<{
    id: string;
    workerId: string;
    authorName: string;
    authorRole: string;
    authorSpecialties: string[];
    authorAvatarUrl: string;
    authorPhone: string;
    authorCity: string;
    caption: string;
    mediaUrl: string | null;
    mediaType: string;
    shareCount: number;
    isSponsored?: boolean;
    createdAt: string;
    likeCount: number;
    likedByMe: boolean;
    comments: Array<{
      id: string;
      postId: string;
      userId: string;
      authorName: string;
      authorAvatarUrl: string;
      body: string;
      mediaUrl: string | null;
      mediaType?: string | null;
      parentCommentId?: string | null;
      likeCount: number;
      likedByMe: boolean;
      createdAt: string;
    }>;
  }>;
  feedPosts?: Array<{
    id: string;
    workerId: string;
    caption: string;
    mediaUrl: string | null;
    mediaType: string;
    shareCount: number;
    isSponsored?: boolean;
    createdAt: string;
    authorName: string;
    authorRole: string;
    authorCity: string;
    authorPhone: string;
    authorAvatarUrl: string;
    authorSpecialties: string[];
    likeCount: number;
    likedByMe: boolean;
    comments: Array<{
      id: string;
      postId: string;
      userId: string;
      authorName: string;
      authorAvatarUrl: string;
      body: string;
      mediaUrl: string | null;
      mediaType?: string | null;
      parentCommentId?: string | null;
      likeCount: number;
      likedByMe: boolean;
      createdAt: string;
    }>;
  }>;
  reviews?: Array<{
    id: string;
    rating: number;
    comment: string;
    reviewerId?: string;
    createdAt: string;
  }>;
  payroll?: QworxTask[];
  workshopSettings?: QworxWorkshopSettings[];
  workshopStagePrices?: QworxStagePrice[];
  workshopModelStagePrices?: QworxStagePrice[];
  workshopSalons?: QworxWorkshopSalon[];
  workerDirectory?: Array<{ id: string; name: string }>;
  inventory?: QworxInventoryItem[];
  showroomInventory?: QworxShowroomInventoryItem[];
  showroomOrders?: QworxShowroomOrder[];
  showroomInventoryMovements?: Array<{
    id: string;
    inventoryItemId: string | null;
    orderId: string | null;
    kind: string;
    quantity: string;
    note: string;
    createdAt: string;
  }>;
  showroomMoneyMovements?: QworxShowroomMoneyMovement[];
  showroomDebts?: QworxShowroomDebt[];
  inventoryMovements?: QworxInventoryMovement[];
  supplierOffers?: QworxSupplierOffer[];
  supplierProducts?: QworxSupplierProduct[];
  supplierDebts?: QworxSupplierDebt[];
  supplierInvoices?: QworxSupplierInvoice[];
  supplierInvoiceItems?: QworxSupplierInvoiceItem[];
  supplierPayables?: QworxSupplierPayable[];
  supplierMoneyMovements?: QworxSupplierMoneyMovement[];
  supplierFinanceSummary?: QworxSupplierFinanceSummary;
  workshopDebts?: QworxWorkshopDebt[];
  workshopSales?: QworxWorkshopSale[];
  moneyMovements?: QworxWorkshopMoneyMovement[];
  financeSummary?: QworxFinanceSummary;
  workshopModels?: QworxWorkshopModel[];
  materialCosts?: QworxWorkshopMaterialCost[];
  workshopDirectory?: Array<{ id: string; name: string }>;
  supplierDirectory?: Array<{
    id: string;
    name: string;
    city: string;
    bio: string;
    phone: string;
    avatarUrl: string;
    coverUrl: string;
    storeName: string;
    supplierCategory: QworxProfile["supplierCategory"];
    supplierPaymentTerms: QworxProfile["supplierPaymentTerms"];
    supplierDeliveryAvailable: boolean;
    supplierDeliveryDetails: string;
  }>;
  purchaseOrders?: QworxPurchaseOrder[];
  supplierOrders?: QworxPurchaseOrder[];
  profileDirectory?: QworxDirectoryProfile[];
  savedProfiles?: Array<Pick<QworxDirectoryProfile, "id" | "role" | "name" | "city" | "avatarUrl">>;
  followingProfiles?: Array<
    Pick<QworxDirectoryProfile, "id" | "role" | "name" | "city" | "bio" | "avatarUrl">
  >;
  activeStories?: QworxStory[];
};

export type QworxNotification = {
  id: string;
  recipientUserId: string;
  recipientRole: string;
  actorName: string;
  kind: string;
  title: string;
  body: string;
  href: string;
  createdAt: string;
  readAt: string | null;
};

export function useQworxNotifications() {
  const { isLoaded, isSignedIn, user } = useUser();
  const { profession } = useProfession();
  const queryClient = useQueryClient();
  const notificationQueryKey = [
    ...getGetQworxNotificationsQueryKey(),
    "recipient",
    user?.id ?? "anonymous",
    "role",
    profession ?? "unknown",
  ];
  const query = useGetQworxNotifications({
    query: {
      enabled: isLoaded && !!isSignedIn && !!profession,
      queryKey: notificationQueryKey,
      refetchInterval: 15_000,
      refetchOnMount: true,
      refetchOnWindowFocus: false,
    },
  });
  const action = useQworxAction({
    mutation: {
      onSuccess: () =>
        queryClient.invalidateQueries({ queryKey: notificationQueryKey, exact: true }),
    },
  });
  const notifications = (query.data?.notifications ?? []).filter(
    (notification) =>
      notification.recipientUserId === user?.id && notification.recipientRole === profession,
  );
  return { ...query, notifications, action };
}

export function useQworxState(
  profileId?: string,
  options?: {
    authorRole?: string;
    postId?: string;
    includeFinance?: boolean;
    includeWorkshopCalculator?: boolean;
  },
) {
  const { isLoaded, isSignedIn, user } = useUser();
  const queryClient = useQueryClient();
  const params =
    profileId || options ? { ...(profileId ? { profileId } : {}), ...options } : undefined;
  const query = useGetQworxState(params, {
    query: {
      enabled: isLoaded && !!isSignedIn,
      queryKey: [...getGetQworxStateQueryKey(params), user?.id],
      refetchInterval:
        options?.includeFinance || options?.includeWorkshopCalculator ? 60_000 : 30_000,
      refetchOnMount: true,
      refetchOnWindowFocus: false,
    },
  });
  const action = useQworxAction({
    mutation: {
      onSuccess: () => queryClient.invalidateQueries({ queryKey: getGetQworxStateQueryKey() }),
    },
  });
  return { ...query, state: query.data as QworxState | undefined, action };
}
