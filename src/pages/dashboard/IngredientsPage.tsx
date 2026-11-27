import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Calendar,
  Camera,
  Carrot,
  Check,
  CheckCircle2,
  ImagePlus,
  Loader2,
  Pencil,
  Plus,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { EmptyState } from '../../components/dashboard/EmptyState';
import { useAuth } from '../../context/AuthContext';
import { useNutritionData } from '../../context/NutritionDataContext';
import { identifyIngredientsFromPhoto } from '../../services/ingredientVisionApi';
import type { IngredientRecord } from '../../types/database';
import { getTodayDateString } from '../../utils/date';
import {
  getExpiryStatus,
  INGREDIENT_CATEGORIES,
  INGREDIENT_UNITS,
  validateIngredientImage,
  validateIngredientInput,
  type AiIngredientSuggestion,
} from '../../utils/ingredientsManager';

interface EditableSuggestion extends AiIngredientSuggestion {
  expiryDate: string;
}

export const IngredientsPage: React.FC = () => {
  const { session } = useAuth();
  const {
    ingredients,
    ingredientPhotoUrls,
    addIngredient,
    updateIngredient,
    removeIngredient,
    uploadIngredientPhoto,
    removeIngredientPhoto,
  } = useNutritionData();

  const [showForm, setShowForm] = useState(false);
  const [editingItem, setEditingItem] = useState<IngredientRecord | null>(null);
  const [name, setName] = useState('');
  const [quantityValue, setQuantityValue] = useState('1');
  const [unit, setUnit] = useState<string>('unit');
  const [category, setCategory] = useState<string>('Produce');
  const [expiryDate, setExpiryDate] = useState('');
  const [selectedPhotoFile, setSelectedPhotoFile] = useState<File | null>(null);
  const [photoPreviewUrl, setPhotoPreviewUrl] = useState<string | null>(null);
  const [removeExistingPhoto, setRemoveExistingPhoto] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<{
    name?: string;
    quantityValue?: string;
    unit?: string;
    expiryDate?: string;
    photo?: string;
  }>({});
  const [submitting, setSubmitting] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);

  // Gemini Vision AI suggestion state
  const [scanFile, setScanFile] = useState<File | null>(null);
  const [scanPreviewUrl, setScanPreviewUrl] = useState<string | null>(null);
  const [scanning, setScanning] = useState(false);
  const [scanError, setScanError] = useState<string | null>(null);
  const [scanDisclaimer, setScanDisclaimer] = useState<string | null>(null);
  const [suggestions, setSuggestions] = useState<EditableSuggestion[]>([]);
  const [hasScanned, setHasScanned] = useState(false);
  const [savingSuggestionId, setSavingSuggestionId] = useState<string | null>(
    null
  );
  const [attachScannedPhoto, setAttachScannedPhoto] = useState(false);
  const [uploadedScanPhotoPath, setUploadedScanPhotoPath] = useState<
    string | null
  >(null);

  const scanAbortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    return () => {
      if (photoPreviewUrl) URL.revokeObjectURL(photoPreviewUrl);
    };
  }, [photoPreviewUrl]);

  useEffect(() => {
    return () => {
      if (scanPreviewUrl) URL.revokeObjectURL(scanPreviewUrl);
    };
  }, [scanPreviewUrl]);

  const resetForm = () => {
    setEditingItem(null);
    setName('');
    setQuantityValue('1');
    setUnit('unit');
    setCategory('Produce');
    setExpiryDate('');
    setSelectedPhotoFile(null);
    if (photoPreviewUrl) URL.revokeObjectURL(photoPreviewUrl);
    setPhotoPreviewUrl(null);
    setRemoveExistingPhoto(false);
    setFieldErrors({});
  };

  const openAddForm = () => {
    resetForm();
    setActionError(null);
    setActionSuccess(null);
    setShowForm(true);
  };

  const openEditForm = (item: IngredientRecord) => {
    resetForm();
    setEditingItem(item);
    setName(item.name);
    setQuantityValue(String(item.quantity_value ?? 1));
    setUnit(item.unit || 'unit');
    setCategory(item.category || 'Produce');
    setExpiryDate(item.expiry_date ?? '');
    setActionError(null);
    setActionSuccess(null);
    setShowForm(true);
  };

  const handlePhotoFileChange = (
    event: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = event.target.files?.[0] ?? null;
    if (!file) return;

    const validation = validateIngredientImage(file);
    if (!validation.valid) {
      setFieldErrors((prev) => ({ ...prev, photo: validation.error }));
      event.target.value = '';
      return;
    }

    setFieldErrors((prev) => ({ ...prev, photo: undefined }));
    if (photoPreviewUrl) URL.revokeObjectURL(photoPreviewUrl);
    setSelectedPhotoFile(file);
    setPhotoPreviewUrl(URL.createObjectURL(file));
    setRemoveExistingPhoto(false);
  };

  const handleFormSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setActionError(null);
    setActionSuccess(null);

    const validation = validateIngredientInput({
      name,
      quantityValue,
      unit,
      category,
      expiryDate,
    });

    if (!validation.valid || validation.parsedQuantityValue === undefined) {
      setFieldErrors((prev) => ({ ...prev, ...validation.errors }));
      return;
    }

    setFieldErrors({});
    setSubmitting(true);

    let nextPhotoPath: string | null = editingItem?.photo_path ?? null;

    if (removeExistingPhoto && editingItem?.photo_path) {
      await removeIngredientPhoto(editingItem.photo_path);
      nextPhotoPath = null;
    }

    if (selectedPhotoFile) {
      const uploadResult = await uploadIngredientPhoto(selectedPhotoFile);
      if (uploadResult.error) {
        setActionError(uploadResult.error);
        setSubmitting(false);
        return;
      }
      if (editingItem?.photo_path && !removeExistingPhoto) {
        await removeIngredientPhoto(editingItem.photo_path);
      }
      nextPhotoPath = uploadResult.photoPath;
    }

    if (editingItem) {
      const { error } = await updateIngredient(editingItem.id, {
        name: name.trim(),
        quantity_value: validation.parsedQuantityValue,
        unit,
        category,
        expiry_date: expiryDate.trim() || null,
        photo_path: nextPhotoPath,
      });

      setSubmitting(false);
      if (error) {
        setActionError(error);
        return;
      }

      setActionSuccess(`Updated "${name.trim()}".`);
    } else {
      const { error } = await addIngredient({
        name: name.trim(),
        quantity_value: validation.parsedQuantityValue,
        unit,
        category,
        expiry_date: expiryDate.trim() || null,
        photo_path: nextPhotoPath,
      });

      setSubmitting(false);
      if (error) {
        setActionError(error);
        return;
      }

      setActionSuccess(`Added "${name.trim()}" to your home ingredients.`);
    }

    resetForm();
    setShowForm(false);
  };

  const handleScanFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0] ?? null;
    if (!file) return;

    const validation = validateIngredientImage(file);
    if (!validation.valid) {
      setScanError(validation.error ?? 'Invalid image file.');
      event.target.value = '';
      return;
    }

    setScanError(null);
    setHasScanned(false);
    setSuggestions([]);
    setScanDisclaimer(null);
    setUploadedScanPhotoPath(null);
    if (scanPreviewUrl) URL.revokeObjectURL(scanPreviewUrl);
    setScanFile(file);
    setScanPreviewUrl(URL.createObjectURL(file));
  };

  const handleIdentifyIngredients = async () => {
    if (!scanFile) {
      setScanError('Please choose a JPEG, PNG, or WebP photo first.');
      return;
    }

    setScanError(null);
    setActionError(null);
    setActionSuccess(null);
    setScanning(true);
    setHasScanned(true);

    scanAbortRef.current?.abort();
    const controller = new AbortController();
    scanAbortRef.current = controller;

    try {
      const result = await identifyIngredientsFromPhoto(
        scanFile,
        session?.access_token,
        controller.signal
      );
      setSuggestions(
        result.suggestions.map((item) => ({
          ...item,
          expiryDate: '',
        }))
      );
      setScanDisclaimer(result.disclaimer);
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return;
      setSuggestions([]);
      setScanError(
        err instanceof Error
          ? err.message
          : 'Unable to analyze this image right now.'
      );
    } finally {
      setScanning(false);
    }
  };

  const updateSuggestionField = (
    id: string,
    field: keyof EditableSuggestion,
    value: string | number
  ) => {
    setSuggestions((prev) =>
      prev.map((item) => (item.id === id ? { ...item, [field]: value } : item))
    );
  };

  const handleConfirmSuggestion = async (suggestion: EditableSuggestion) => {
    setActionError(null);
    setActionSuccess(null);

    const validation = validateIngredientInput({
      name: suggestion.name,
      quantityValue: String(suggestion.suggestedQuantity),
      unit: suggestion.suggestedUnit,
      category: suggestion.suggestedCategory,
      expiryDate: suggestion.expiryDate,
    });

    if (!validation.valid || validation.parsedQuantityValue === undefined) {
      const firstErr =
        Object.values(validation.errors).find(Boolean) ??
        'Please confirm a valid name and quantity.';
      setActionError(firstErr);
      return;
    }

    setSavingSuggestionId(suggestion.id);

    let uploadedPhotoPath: string | null = attachScannedPhoto
      ? uploadedScanPhotoPath
      : null;
    if (attachScannedPhoto && scanFile && !uploadedPhotoPath) {
      const uploadResult = await uploadIngredientPhoto(scanFile);
      if (uploadResult.error) {
        setActionError(uploadResult.error);
        setSavingSuggestionId(null);
        return;
      }
      uploadedPhotoPath = uploadResult.photoPath;
      setUploadedScanPhotoPath(uploadedPhotoPath);
    }

    const { error } = await addIngredient({
      name: suggestion.name.trim(),
      quantity_value: validation.parsedQuantityValue,
      unit: suggestion.suggestedUnit,
      category: suggestion.suggestedCategory,
      expiry_date: suggestion.expiryDate.trim() || null,
      photo_path: uploadedPhotoPath,
    });

    setSavingSuggestionId(null);

    if (error) {
      setActionError(error);
      return;
    }

    setSuggestions((prev) => prev.filter((item) => item.id !== suggestion.id));
    setActionSuccess(
      `Confirmed and saved "${suggestion.name.trim()}" to your home ingredients.`
    );
  };

  const handleDelete = async (item: IngredientRecord) => {
    setActionError(null);
    setActionSuccess(null);
    const { error } = await removeIngredient(item.id);
    if (error) {
      setActionError(error);
      return;
    }
    if (editingItem?.id === item.id) {
      resetForm();
      setShowForm(false);
    }
    setActionSuccess(`Removed "${item.name}".`);
  };

  const today = getTodayDateString();

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 rounded-3xl border border-warm-border bg-warm-card p-6 shadow-soft sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-charcoal-900">
            Home Ingredients Manager
          </h1>
          <p className="mt-1 text-sm text-charcoal-600">
            Track quantities, units, expiry dates, and photos—or scan a photo to
            confirm AI-suggested ingredients before saving.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            if (showForm) {
              resetForm();
              setShowForm(false);
            } else {
              openAddForm();
            }
          }}
          className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-sage-600 px-5 py-2.5 text-sm font-semibold text-warm-white shadow-soft transition-all duration-200 hover:-translate-y-0.5 hover:bg-sage-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-sage-500 sm:w-auto"
        >
          {showForm ? (
            <X className="h-4 w-4" aria-hidden="true" />
          ) : (
            <Plus className="h-4 w-4" aria-hidden="true" />
          )}
          {showForm ? 'Close Form' : 'Add Ingredient'}
        </button>
      </div>

      {/* Feedback Alerts */}
      {actionError && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-2xl border border-red-200 bg-red-50 p-4 text-xs text-red-800"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{actionError}</span>
        </div>
      )}

      {actionSuccess && (
        <div
          role="status"
          className="flex items-start gap-2.5 rounded-2xl border border-sage-200 bg-sage-50 p-4 text-xs text-sage-900"
        >
          <CheckCircle2
            className="mt-0.5 h-4 w-4 shrink-0 text-sage-700"
            aria-hidden="true"
          />
          <span>{actionSuccess}</span>
        </div>
      )}

      {/* Add / Edit Form */}
      {showForm && (
        <form
          onSubmit={handleFormSubmit}
          noValidate
          className="rounded-3xl border border-sage-200 bg-warm-card p-6 shadow-soft"
        >
          <h2 className="text-base font-semibold text-charcoal-900">
            {editingItem
              ? `Edit "${editingItem.name}"`
              : 'Add a home ingredient'}
          </h2>

          <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            <div className="lg:col-span-2">
              <label
                htmlFor="ingredient-name"
                className="block text-xs font-semibold text-charcoal-700"
              >
                Ingredient Name
              </label>
              <input
                id="ingredient-name"
                type="text"
                required
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  if (fieldErrors.name) {
                    setFieldErrors((prev) => ({ ...prev, name: undefined }));
                  }
                }}
                placeholder="e.g., Baby spinach"
                className="mt-1.5 w-full rounded-xl border border-warm-border bg-warm-white px-3.5 py-2.5 text-sm text-charcoal-900 placeholder:text-charcoal-400 focus:border-sage-500 focus:outline-none focus:ring-2 focus:ring-sage-200"
              />
              {fieldErrors.name && (
                <p className="mt-1 text-xs text-red-700">{fieldErrors.name}</p>
              )}
            </div>

            <div>
              <label
                htmlFor="ingredient-qty-value"
                className="block text-xs font-semibold text-charcoal-700"
              >
                Quantity
              </label>
              <input
                id="ingredient-qty-value"
                type="number"
                step="any"
                min="0.01"
                value={quantityValue}
                onChange={(e) => {
                  setQuantityValue(e.target.value);
                  if (fieldErrors.quantityValue) {
                    setFieldErrors((prev) => ({
                      ...prev,
                      quantityValue: undefined,
                    }));
                  }
                }}
                className="mt-1.5 w-full rounded-xl border border-warm-border bg-warm-white px-3.5 py-2.5 text-sm text-charcoal-900 focus:border-sage-500 focus:outline-none focus:ring-2 focus:ring-sage-200"
              />
              {fieldErrors.quantityValue && (
                <p className="mt-1 text-xs text-red-700">
                  {fieldErrors.quantityValue}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="ingredient-unit"
                className="block text-xs font-semibold text-charcoal-700"
              >
                Unit
              </label>
              <select
                id="ingredient-unit"
                value={unit}
                onChange={(e) => setUnit(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-warm-border bg-warm-white px-3.5 py-2.5 text-sm text-charcoal-900 focus:border-sage-500 focus:outline-none focus:ring-2 focus:ring-sage-200"
              >
                {INGREDIENT_UNITS.map((itemUnit) => (
                  <option key={itemUnit} value={itemUnit}>
                    {itemUnit}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="ingredient-category"
                className="block text-xs font-semibold text-charcoal-700"
              >
                Category
              </label>
              <select
                id="ingredient-category"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-warm-border bg-warm-white px-3.5 py-2.5 text-sm text-charcoal-900 focus:border-sage-500 focus:outline-none focus:ring-2 focus:ring-sage-200"
              >
                {INGREDIENT_CATEGORIES.map((itemCat) => (
                  <option key={itemCat} value={itemCat}>
                    {itemCat}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="ingredient-expiry"
                className="block text-xs font-semibold text-charcoal-700"
              >
                Expiry Date (optional)
              </label>
              <input
                id="ingredient-expiry"
                type="date"
                value={expiryDate}
                onChange={(e) => setExpiryDate(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-warm-border bg-warm-white px-3.5 py-2.5 text-sm text-charcoal-900 focus:border-sage-500 focus:outline-none focus:ring-2 focus:ring-sage-200"
              />
              {fieldErrors.expiryDate && (
                <p className="mt-1 text-xs text-red-700">
                  {fieldErrors.expiryDate}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="ingredient-photo-upload"
                className="block text-xs font-semibold text-charcoal-700"
              >
                Ingredient Photo (optional, JPEG/PNG/WebP, max 5 MB)
              </label>
              <div className="mt-1.5 flex flex-wrap items-center gap-3">
                <label
                  htmlFor="ingredient-photo-upload"
                  className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-warm-border bg-warm-white px-3.5 py-2.5 text-xs font-semibold text-charcoal-800 transition-colors hover:bg-cream-100"
                >
                  <ImagePlus className="h-4 w-4 text-sage-600" aria-hidden="true" />
                  {selectedPhotoFile ? 'Change Photo' : 'Upload Photo'}
                </label>
                <input
                  id="ingredient-photo-upload"
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handlePhotoFileChange}
                  className="sr-only"
                />

                {(photoPreviewUrl ||
                  (editingItem?.photo_path &&
                    !removeExistingPhoto &&
                    ingredientPhotoUrls[editingItem.photo_path])) && (
                  <div className="flex items-center gap-2">
                    <img
                      src={
                        photoPreviewUrl ??
                        ingredientPhotoUrls[editingItem!.photo_path!]
                      }
                      alt="Ingredient preview"
                      className="h-10 w-10 rounded-lg border border-warm-border object-cover"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedPhotoFile(null);
                        if (photoPreviewUrl) URL.revokeObjectURL(photoPreviewUrl);
                        setPhotoPreviewUrl(null);
                        setRemoveExistingPhoto(true);
                      }}
                      className="text-xs font-medium text-red-700 hover:underline"
                    >
                      Remove
                    </button>
                  </div>
                )}
              </div>
              {fieldErrors.photo && (
                <p className="mt-1 text-xs text-red-700">{fieldErrors.photo}</p>
              )}
            </div>
          </div>

          <div className="mt-5 flex justify-end gap-3">
            <button
              type="button"
              onClick={() => {
                resetForm();
                setShowForm(false);
              }}
              className="rounded-full border border-warm-border px-4 py-2 text-xs font-semibold text-charcoal-700 transition-colors hover:bg-cream-100"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-2 rounded-full bg-sage-600 px-5 py-2 text-xs font-semibold text-warm-white transition-colors hover:bg-sage-700 disabled:opacity-60"
            >
              {submitting && (
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              )}
              {submitting
                ? 'Saving...'
                : editingItem
                  ? 'Save Changes'
                  : 'Save Ingredient'}
            </button>
          </div>
        </form>
      )}

      {/* Gemini Vision Ingredient Identification Panel */}
      <section className="rounded-3xl border border-warm-border bg-warm-card p-6 shadow-soft">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-sage-100 text-sage-700">
              <Sparkles className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-charcoal-900">
                Identify Ingredients From Photo (Gemini Vision)
              </h2>
              <p className="mt-0.5 text-xs text-charcoal-600">
                Upload a photo of your groceries or fridge to get suggested
                ingredients. You must review and confirm names and quantities
                before anything is saved.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <label
              htmlFor="vision-photo-input"
              className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-warm-border bg-cream-50 px-4 py-2 text-xs font-semibold text-charcoal-800 transition-colors hover:bg-cream-100"
            >
              <Camera className="h-4 w-4 text-sage-600" aria-hidden="true" />
              {scanFile ? 'Choose Another Photo' : 'Select Photo'}
            </label>
            <input
              id="vision-photo-input"
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={handleScanFileChange}
              className="sr-only"
            />

            <button
              type="button"
              onClick={handleIdentifyIngredients}
              disabled={!scanFile || scanning}
              className="inline-flex items-center gap-2 rounded-full bg-charcoal-800 px-4 py-2 text-xs font-semibold text-warm-white transition-colors hover:bg-charcoal-900 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {scanning ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              {scanning ? 'Analyzing Photo...' : 'Identify Visible Ingredients'}
            </button>
          </div>
        </div>

        {scanPreviewUrl && (
          <div className="mt-4 flex flex-col gap-3 rounded-2xl border border-warm-border bg-cream-50/70 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-3">
              <img
                src={scanPreviewUrl}
                alt="Selected photo for ingredient identification"
                className="h-14 w-14 rounded-xl border border-warm-border object-cover"
              />
              <div>
                <p className="text-xs font-semibold text-charcoal-900">
                  {scanFile?.name}
                </p>
                <p className="text-[11px] text-charcoal-500">
                  {scanFile
                    ? `${(scanFile.size / 1024).toFixed(0)} KB • ${scanFile.type}`
                    : ''}
                </p>
              </div>
            </div>

            <label className="inline-flex items-center gap-2 text-xs font-medium text-charcoal-700">
              <input
                type="checkbox"
                checked={attachScannedPhoto}
                onChange={(e) => setAttachScannedPhoto(e.target.checked)}
                className="h-4 w-4 rounded border-warm-border text-sage-600 focus:ring-sage-500"
              />
              Attach this photo when confirming items
            </label>
          </div>
        )}

        {scanError && (
          <div
            role="alert"
            className="mt-4 flex items-start gap-2.5 rounded-2xl border border-red-200 bg-red-50 p-3.5 text-xs text-red-800"
          >
            <AlertCircle
              className="mt-0.5 h-4 w-4 shrink-0"
              aria-hidden="true"
            />
            <span>{scanError}</span>
          </div>
        )}

        {hasScanned && !scanning && !scanError && suggestions.length === 0 && (
          <div className="mt-4 rounded-2xl border border-warm-border bg-cream-50 p-4 text-xs text-charcoal-700">
            No visible food ingredients were suggested for this photo. You can
            try a clearer photo or add ingredients manually above.
          </div>
        )}

        {suggestions.length > 0 && (
          <div className="mt-5 space-y-3">
            <div className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-900">
              {scanDisclaimer ??
                'AI suggestions only. Confirm ingredient names and quantities before saving.'}
            </div>

            <div className="space-y-3">
              {suggestions.map((suggestion) => (
                <div
                  key={suggestion.id}
                  className="rounded-2xl border border-sage-200 bg-sage-50/50 p-4"
                >
                  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
                    <div className="lg:col-span-2">
                      <label className="block text-[11px] font-semibold text-charcoal-700">
                        Confirmed Name
                      </label>
                      <input
                        type="text"
                        value={suggestion.name}
                        onChange={(e) =>
                          updateSuggestionField(
                            suggestion.id,
                            'name',
                            e.target.value
                          )
                        }
                        className="mt-1 w-full rounded-xl border border-warm-border bg-warm-white px-3 py-2 text-xs text-charcoal-900 focus:border-sage-500 focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-semibold text-charcoal-700">
                        Quantity
                      </label>
                      <input
                        type="number"
                        step="any"
                        min="0.01"
                        value={suggestion.suggestedQuantity}
                        onChange={(e) =>
                          updateSuggestionField(
                            suggestion.id,
                            'suggestedQuantity',
                            e.target.value
                          )
                        }
                        className="mt-1 w-full rounded-xl border border-warm-border bg-warm-white px-3 py-2 text-xs text-charcoal-900 focus:border-sage-500 focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-semibold text-charcoal-700">
                        Unit
                      </label>
                      <select
                        value={suggestion.suggestedUnit}
                        onChange={(e) =>
                          updateSuggestionField(
                            suggestion.id,
                            'suggestedUnit',
                            e.target.value
                          )
                        }
                        className="mt-1 w-full rounded-xl border border-warm-border bg-warm-white px-3 py-2 text-xs text-charcoal-900 focus:border-sage-500 focus:outline-none"
                      >
                        {INGREDIENT_UNITS.map((u) => (
                          <option key={u} value={u}>
                            {u}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-[11px] font-semibold text-charcoal-700">
                        Category
                      </label>
                      <select
                        value={suggestion.suggestedCategory}
                        onChange={(e) =>
                          updateSuggestionField(
                            suggestion.id,
                            'suggestedCategory',
                            e.target.value
                          )
                        }
                        className="mt-1 w-full rounded-xl border border-warm-border bg-warm-white px-3 py-2 text-xs text-charcoal-900 focus:border-sage-500 focus:outline-none"
                      >
                        {INGREDIENT_CATEGORIES.map((c) => (
                          <option key={c} value={c}>
                            {c}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-[11px] font-semibold text-charcoal-700">
                        Expiry (optional)
                      </label>
                      <input
                        type="date"
                        value={suggestion.expiryDate}
                        onChange={(e) =>
                          updateSuggestionField(
                            suggestion.id,
                            'expiryDate',
                            e.target.value
                          )
                        }
                        className="mt-1 w-full rounded-xl border border-warm-border bg-warm-white px-3 py-2 text-xs text-charcoal-900 focus:border-sage-500 focus:outline-none"
                      />
                    </div>
                  </div>

                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[11px] text-charcoal-500">
                      {suggestion.note
                        ? `AI note: ${suggestion.note}`
                        : 'Suggested from uploaded photo'}
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          setSuggestions((prev) =>
                            prev.filter((s) => s.id !== suggestion.id)
                          )
                        }
                        className="rounded-full border border-warm-border bg-warm-white px-3 py-1.5 text-xs font-medium text-charcoal-600 hover:bg-cream-100"
                      >
                        Discard
                      </button>
                      <button
                        type="button"
                        disabled={savingSuggestionId === suggestion.id}
                        onClick={() => void handleConfirmSuggestion(suggestion)}
                        className="inline-flex items-center gap-1.5 rounded-full bg-sage-600 px-4 py-1.5 text-xs font-semibold text-warm-white hover:bg-sage-700 disabled:opacity-60"
                      >
                        {savingSuggestionId === suggestion.id ? (
                          <Loader2
                            className="h-3.5 w-3.5 animate-spin"
                            aria-hidden="true"
                          />
                        ) : (
                          <Check className="h-3.5 w-3.5" aria-hidden="true" />
                        )}
                        Confirm &amp; Save
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* Ingredients Inventory List */}
      <section className="rounded-3xl border border-warm-border bg-warm-card p-6 shadow-soft">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-base font-semibold text-charcoal-900">
            Saved Ingredients ({ingredients.length})
          </h2>
        </div>

        {ingredients.length === 0 ? (
          <EmptyState
            icon={Carrot}
            title="Your home ingredients list is empty"
            description="Add ingredients manually or upload a photo for AI-assisted suggestions to keep track of quantities, units, and expiry dates."
            actionLabel="Add your first ingredient"
            onAction={openAddForm}
          />
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {ingredients.map((item) => {
              const expiryStatus = getExpiryStatus(item.expiry_date, today);
              const signedPhotoUrl = item.photo_path
                ? ingredientPhotoUrls[item.photo_path]
                : undefined;

              return (
                <article
                  key={item.id}
                  className="flex flex-col justify-between gap-3 rounded-2xl border border-warm-border bg-cream-50/60 p-4 transition-colors hover:bg-cream-50"
                >
                  <div className="flex items-start gap-3">
                    {signedPhotoUrl ? (
                      <img
                        src={signedPhotoUrl}
                        alt={item.name}
                        className="h-14 w-14 shrink-0 rounded-xl border border-warm-border object-cover"
                      />
                    ) : (
                      <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl bg-sage-100 text-sage-700">
                        <Carrot className="h-5 w-5" aria-hidden="true" />
                      </div>
                    )}

                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold text-charcoal-900">
                        {item.name}
                      </p>
                      <p className="mt-0.5 text-xs text-charcoal-600">
                        {item.quantity_value ?? ''} {item.unit ?? item.quantity}{' '}
                        &bull; {item.category}
                      </p>

                      {item.expiry_date && (
                        <div className="mt-2 inline-flex items-center gap-1.5">
                          <span
                            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                              expiryStatus === 'expired'
                                ? 'bg-red-100 text-red-800'
                                : expiryStatus === 'expiring-soon'
                                  ? 'bg-amber-100 text-amber-900'
                                  : 'bg-sage-100 text-sage-800'
                            }`}
                          >
                            <Calendar
                              className="h-3 w-3"
                              aria-hidden="true"
                            />
                            {expiryStatus === 'expired'
                              ? `Expired (${item.expiry_date})`
                              : expiryStatus === 'expiring-soon'
                                ? `Expiring soon (${item.expiry_date})`
                                : `Exp: ${item.expiry_date}`}
                          </span>
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center justify-end gap-2 border-t border-warm-border/70 pt-3">
                    <button
                      type="button"
                      onClick={() => openEditForm(item)}
                      className="inline-flex items-center gap-1.5 rounded-full border border-warm-border bg-warm-card px-3 py-1.5 text-xs font-medium text-charcoal-700 transition-colors hover:border-sage-300 hover:text-sage-800"
                    >
                      <Pencil className="h-3 w-3" aria-hidden="true" />
                      Edit
                    </button>

                    <button
                      type="button"
                      onClick={() => void handleDelete(item)}
                      aria-label={`Remove ${item.name}`}
                      className="inline-flex items-center gap-1.5 rounded-full border border-warm-border bg-warm-card px-3 py-1.5 text-xs font-medium text-charcoal-600 transition-colors hover:border-red-200 hover:bg-red-50 hover:text-red-700"
                    >
                      <Trash2 className="h-3 w-3" aria-hidden="true" />
                      Delete
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
};
