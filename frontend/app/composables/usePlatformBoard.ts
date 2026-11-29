import type { MaybeRefOrGetter } from 'vue';
import type { BoardEntry, Material, Measurement, Publication } from '~/types/postle';
import { errorMessage } from '~/utils/postle';

/** Loads the board, preserving missing-statistics states and discarding stale requests. */
export function usePlatformBoard(materials: MaybeRefOrGetter<Material[]>) {
  const entries = ref<BoardEntry[]>([]);
  const loading = ref(false);
  const error = ref('');
  let version = 0;

  async function load() {
    const current = ++version;
    loading.value = true;
    error.value = '';
    try {
      const groups = await Promise.all(
        toValue(materials).map(async (material) => {
          const publications = await $fetch<Publication[]>(
            `/api/backend/materials/${material.id}/publications`,
          );
          return Promise.all(
            publications.map(async (publication): Promise<BoardEntry> => {
              try {
                const measurements = await $fetch<Measurement[]>(
                  `/api/backend/publications/${publication.id}/measurements`,
                );
                return {
                  material,
                  publication,
                  latest: measurements.at(-1) ?? null,
                  previous: measurements.at(-2) ?? null,
                  failed: false,
                };
              } catch {
                return { material, publication, latest: null, previous: null, failed: true };
              }
            }),
          );
        }),
      );
      if (current === version)
        entries.value = groups
          .flat()
          .sort(
            (a, b) => Date.parse(b.publication.publishedAt) - Date.parse(a.publication.publishedAt),
          );
    } catch (cause) {
      if (current === version) error.value = errorMessage(cause);
    } finally {
      if (current === version) loading.value = false;
    }
  }

  watch(() => toValue(materials), load, { immediate: true });
  onScopeDispose(() => {
    version++;
  });
  return { entries, loading, error, load };
}
