package app.triply.roteiros.service;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.List;
import java.util.concurrent.atomic.AtomicLong;

import org.junit.jupiter.api.Test;

import app.triply.roteiros.model.Place;

class PlacesCacheTest {

    private final AtomicLong now = new AtomicLong(1_000);
    private final PlacesCache cache = new PlacesCache(10_000, 3, now::get);
    private final List<Place> places = List.of(new Place("N1", "Lugar", null, null, 0, 0));

    @Test
    void expiraDepoisDaValidade() {
        cache.put("a", places);
        now.addAndGet(9_999);
        assertThat(cache.get("a")).isEqualTo(places);
        now.addAndGet(1);
        assertThat(cache.get("a")).isNull();
    }

    @Test
    void cheioDescartaOMaisAntigo() {
        cache.put("a", places);
        now.incrementAndGet();
        cache.put("b", places);
        now.incrementAndGet();
        cache.put("c", places);
        now.incrementAndGet();
        cache.put("d", places);

        assertThat(cache.size()).isEqualTo(3);
        assertThat(cache.get("a")).isNull();
        assertThat(cache.get("b")).isNotNull();
        assertThat(cache.get("d")).isNotNull();
    }
}
