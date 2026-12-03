package app.triply.roteiros.service;

import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.function.LongSupplier;

import app.triply.roteiros.model.Place;

/**
 * Cache em memória (por instância) das buscas de lugares, com validade e limite de entradas.
 * Ao encher, expira o que venceu e, se ainda faltar espaço, descarta as entradas mais antigas.
 */
class PlacesCache {

    private record Entry(List<Place> places, long storedAt) {
    }

    private final Map<String, Entry> store = new ConcurrentHashMap<>();
    private final long ttlMillis;
    private final int maxEntries;
    private final LongSupplier clock;

    PlacesCache(long ttlMillis, int maxEntries, LongSupplier clock) {
        this.ttlMillis = ttlMillis;
        this.maxEntries = maxEntries;
        this.clock = clock;
    }

    List<Place> get(String key) {
        Entry entry = store.get(key);
        if (entry == null) return null;
        if (clock.getAsLong() - entry.storedAt() >= ttlMillis) {
            store.remove(key, entry);
            return null;
        }
        return entry.places();
    }

    synchronized void put(String key, List<Place> places) {
        long now = clock.getAsLong();
        if (!store.containsKey(key) && store.size() >= maxEntries) {
            store.values().removeIf(e -> now - e.storedAt() >= ttlMillis);
            int excess = store.size() - maxEntries + 1;
            if (excess > 0) {
                store.entrySet().stream()
                        .sorted(Comparator.comparingLong(e -> e.getValue().storedAt()))
                        .limit(excess)
                        .map(Map.Entry::getKey)
                        .toList()
                        .forEach(store::remove);
            }
        }
        store.put(key, new Entry(places, now));
    }

    int size() {
        return store.size();
    }
}
