import { useCallback, useEffect, useId, useState } from "react";
import api from "../../services/api";
import OwnerPlanUpgradeCallout from "../OwnerPlanUpgradeCallout";
import { getStoredRestaurant } from "../../utils/authStorage";
import { normalizeMediaUrl } from "../../utils/mediaUrl";
import { hasFeature, isPlanFeatureDeniedError } from "../../utils/planAccess";
import ConfirmDialog from "../ui/ConfirmDialog";

function Field({ label, children }) {
  return (
    <div className="min-w-0">
      <label className="mb-1.5 block text-sm font-bold text-slate-800">
        {label}
      </label>
      {children}
    </div>
  );
}

function formatDateTime(value) {
  if (!value) return "--";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return "--";
  }
  return date.toLocaleString();
}

/**
 * Owner story CRUD (upload / list / delete) — same behavior as the former
 * Settings → Marketing stories block; used by `StoriesPage`.
 */
export default function OwnerStoriesManager() {
  const storyInputId = useId();
  const [stories, setStories] = useState([]);
  const [storyImage, setStoryImage] = useState(null);
  const [storyCaption, setStoryCaption] = useState("");
  const [storiesLoading, setStoriesLoading] = useState(true);
  const [storySaving, setStorySaving] = useState(false);
  const [storyDeletingId, setStoryDeletingId] = useState(null);
  const [storyPreviewUrl, setStoryPreviewUrl] = useState("");
  const [storySuccess, setStorySuccess] = useState("");
  const [storyError, setStoryError] = useState("");
  const [storyPlanUpgrade, setStoryPlanUpgrade] = useState(false);
  const [storyPlanMessage, setStoryPlanMessage] = useState("");
  const [storyDeleteTargetId, setStoryDeleteTargetId] = useState(null);

  const loadStories = useCallback(async () => {
    if (!hasFeature(getStoredRestaurant() || {}, "stories")) {
      setStories([]);
      setStoriesLoading(false);
      return;
    }
    try {
      setStoriesLoading(true);
      const response = await api.get("/stories");
      setStories(Array.isArray(response?.data?.stories) ? response.data.stories : []);
    } catch (err) {
      console.error("Failed to load stories:", err);
      setStories([]);
      setStoryError("Failed to load stories.");
    } finally {
      setStoriesLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadStories();
  }, [loadStories]);

  useEffect(() => {
    if (!storyImage) {
      setStoryPreviewUrl("");
      return;
    }

    const objectUrl = URL.createObjectURL(storyImage);
    setStoryPreviewUrl(objectUrl);

    return () => {
      URL.revokeObjectURL(objectUrl);
    };
  }, [storyImage]);

  async function handleStorySubmit(e) {
    e.preventDefault();

    if (!hasFeature(getStoredRestaurant() || {}, "stories")) {
      return;
    }

    try {
      setStorySaving(true);
      setStorySuccess("");
      setStoryError("");
      setStoryPlanUpgrade(false);
      setStoryPlanMessage("");

      if (!storyImage) {
        setStoryError("Please choose a story image.");
        return;
      }

      const formData = new FormData();
      formData.append("image", storyImage);

      if (storyCaption.trim()) {
        formData.append("caption", storyCaption.trim());
      }

      await api.post("/stories", formData, {
        headers: {
          "Content-Type": "multipart/form-data",
        },
      });

      setStoryImage(null);
      setStoryPreviewUrl("");
      setStoryCaption("");
      const fileInput = document.getElementById(storyInputId);
      if (fileInput) {
        fileInput.value = "";
      }

      setStorySuccess("Story uploaded successfully.");
      await loadStories();
    } catch (err) {
      console.error("Failed to upload story:", err);
      if (isPlanFeatureDeniedError(err)) {
        setStoryPlanUpgrade(true);
        setStoryPlanMessage(
          String(err?.response?.data?.message || "").trim()
        );
      } else {
        setStoryError(
          err?.response?.data?.message || "Failed to upload story."
        );
      }
    } finally {
      setStorySaving(false);
    }
  }

  async function performDeleteStory(id) {
    if (!hasFeature(getStoredRestaurant() || {}, "stories")) {
      return;
    }

    try {
      setStoryDeletingId(id);
      setStorySuccess("");
      setStoryError("");

      await api.delete(`/stories/${id}`);
      setStorySuccess("Story deleted successfully.");
      await loadStories();
    } catch (err) {
      console.error("Failed to delete story:", err);
      setStoryError(
        err?.response?.data?.message || "Failed to delete story."
      );
    } finally {
      setStoryDeletingId(null);
    }
  }

  return (
    <div className="space-y-6">
      <ConfirmDialog
        open={storyDeleteTargetId !== null}
        title="Delete story"
        message="Delete this story?"
        confirmLabel="Delete"
        danger
        busy={storyDeletingId !== null}
        onCancel={() => setStoryDeleteTargetId(null)}
        onConfirm={async () => {
          if (storyDeleteTargetId == null) return;
          await performDeleteStory(storyDeleteTargetId);
          setStoryDeleteTargetId(null);
        }}
      />

      {storyPlanUpgrade ? (
        <div className="rounded-2xl border border-amber-200/90 bg-amber-50/50 p-4">
          <OwnerPlanUpgradeCallout message={storyPlanMessage} />
        </div>
      ) : null}

      <div className="grid grid-cols-1 gap-3 xl:grid-cols-[1.05fr_0.95fr]">
        <div className="space-y-2.5">
          {storiesLoading ? (
            <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 px-3 py-3 text-sm text-slate-500">
              Loading stories...
            </div>
          ) : stories.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 px-3 py-3 text-sm text-slate-500">
              No stories uploaded yet.
            </div>
          ) : (
            stories.map((story) => (
              <div
                key={story.id}
                className="rounded-xl border border-slate-200 bg-slate-50 p-3"
              >
                <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
                  <div className="flex min-w-0 gap-3">
                    <div className="h-28 w-28 shrink-0 overflow-hidden rounded-xl border border-slate-200 bg-white">
                      {normalizeMediaUrl(story.image) ? (
                        <img
                          src={normalizeMediaUrl(story.image)}
                          alt={story.caption || "Story"}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center px-2 text-center text-xs font-medium text-slate-400">
                          Image unavailable
                        </div>
                      )}
                    </div>

                    <div className="min-w-0">
                      <h3 className="truncate text-base font-extrabold text-slate-900">
                        {story.caption || "Story"}
                      </h3>

                      <p className="mt-1 text-sm text-slate-600">
                        Expires: {formatDateTime(story.expires_at)}
                      </p>

                      <p className="mt-1 text-sm text-slate-500">
                        Created: {formatDateTime(story.created_at)}
                      </p>

                      <span
                        className={`mt-3 inline-flex rounded-full px-3 py-1 text-xs font-bold ${
                          story.is_active
                            ? "bg-emerald-100 text-emerald-700"
                            : "bg-slate-200 text-slate-600"
                        }`}
                      >
                        {story.is_active ? "Active" : "Inactive"}
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => setStoryDeleteTargetId(story.id)}
                      disabled={storyDeletingId === story.id}
                      className="ui-btn ui-btn--danger"
                    >
                      {storyDeletingId === story.id ? (
                        <>
                          <span
                            className="inline-block h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent"
                            aria-hidden
                          />
                          Deleting…
                        </>
                      ) : (
                        "Delete"
                      )}
                    </button>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>

        <form
          onSubmit={handleStorySubmit}
          className="rounded-xl border border-slate-200 bg-slate-50 p-4"
        >
          <div className="mb-3">
            <h3 className="text-base font-extrabold text-slate-900">
              Upload story
            </h3>
            <p className="mt-0.5 text-xs leading-snug text-slate-500">
              New images show publicly for about 24 hours on supported storefront
              and discovery surfaces.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-3">
            <Field label="Story image">
              <input
                id={storyInputId}
                type="file"
                accept="image/*"
                onChange={(e) => setStoryImage(e.target.files?.[0] || null)}
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm leading-snug"
              />
            </Field>

            {storyPreviewUrl ? (
              <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
                <img
                  src={storyPreviewUrl}
                  alt="Selected story preview"
                  className="h-52 w-full object-cover"
                />
              </div>
            ) : null}

            <Field label="Caption">
              <input
                value={storyCaption}
                onChange={(e) => setStoryCaption(e.target.value)}
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm leading-snug"
                placeholder="Promotion, offer, or announcement"
              />
            </Field>
          </div>

          {storyError ? (
            <div className="mt-4 text-sm text-red-500">{storyError}</div>
          ) : null}

          {storySuccess ? (
            <div className="mt-4 text-sm text-green-600">{storySuccess}</div>
          ) : null}

          <div className="mt-5 flex flex-wrap gap-3">
            <button
              type="submit"
              disabled={storySaving}
              className="ui-btn ui-btn--primary font-bold"
            >
              {storySaving ? (
                <>
                  <span
                    className="inline-block h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent"
                    aria-hidden
                  />
                  Uploading…
                </>
              ) : (
                "Upload story"
              )}
            </button>

            <button
              type="button"
              onClick={() => {
                setStoryImage(null);
                setStoryPreviewUrl("");
                setStoryCaption("");
                setStorySuccess("");
                setStoryError("");
                const fileInput = document.getElementById(storyInputId);
                if (fileInput) {
                  fileInput.value = "";
                }
              }}
              className="ui-btn ui-btn--secondary"
            >
              Clear
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
