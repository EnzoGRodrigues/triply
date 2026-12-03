package app.triply.roteiros.service;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import java.util.Random;
import java.util.stream.IntStream;

import org.junit.jupiter.api.Test;

import app.triply.roteiros.model.Stop;

class RouteOptimizerTest {

    private final RouteOptimizer optimizer = new RouteOptimizer();

    @Test
    void umaEDuasParadasMantemAOrdem() {
        assertThat(optimizer.optimize(List.of(stop(0)))).containsExactly(0);
        assertThat(optimizer.optimize(List.of(stop(0), stop(5)))).containsExactly(0, 1);
    }

    @Test
    void tresParadas() {
        // Partida em 0; a parada mais perto (posição 1) vem antes da mais longe (posição 4).
        assertThat(optimizer.optimize(List.of(stop(0), stop(4), stop(1)))).containsExactly(0, 2, 1);
    }

    @Test
    void pontosNumaLinhaEmbaralhadosSaemEmOrdemCrescente() {
        // Posições na linha: índice 0 → 0, 1 → 3, 2 → 1, 3 → 4, 4 → 2.
        List<Stop> stops = List.of(stop(0), stop(3), stop(1), stop(4), stop(2));
        assertThat(optimizer.optimize(stops)).containsExactly(0, 2, 4, 1, 3);
    }

    @Test
    void partidaNoMeioDaLinha() {
        // Partida na posição 2: o melhor caminho aberto vai primeiro ao lado mais curto.
        List<Stop> stops = List.of(stop(2), stop(0), stop(5), stop(1), stop(3));
        // 2 → 3 → 5 custa 3 e depois volta 5 → 1 → 0 (5): total 8. 2 → 1 → 0 → 3 → 5: 2 + 5 = 7.
        assertThat(optimizer.optimize(stops)).containsExactly(0, 3, 1, 4, 2);
    }

    @Test
    void sempreUmaPermutacaoComPartidaFixaENuncaPiora() {
        Random random = new Random(42);
        for (int round = 0; round < 200; round++) {
            int n = 1 + random.nextInt(25);
            List<Stop> stops = new ArrayList<>();
            for (int i = 0; i < n; i++) {
                stops.add(new Stop(-23.5 - random.nextDouble() * 0.2, -46.6 - random.nextDouble() * 0.2, 0));
            }
            int[] order = optimizer.optimize(stops);

            assertThat(order[0]).isZero();
            assertThat(Arrays.stream(order).sorted().toArray()).isEqualTo(IntStream.range(0, n).toArray());
            assertThat(km(stops, order)).isLessThanOrEqualTo(km(stops, IntStream.range(0, n).toArray()) + 1e-9);
        }
    }

    @Test
    void deterministico() {
        Random random = new Random(7);
        List<Stop> stops = new ArrayList<>();
        for (int i = 0; i < 15; i++) stops.add(new Stop(-23.5 - random.nextDouble() * 0.1, -46.6 - random.nextDouble() * 0.1, 0));
        assertThat(optimizer.optimize(stops)).isEqualTo(optimizer.optimize(stops));
    }

    /** Parada numa linha leste-oeste, a ~1 km por posição. */
    private static Stop stop(int position) {
        return new Stop(-23.55, -46.60 - 0.01 * position, 0);
    }

    private static double km(List<Stop> stops, int[] order) {
        double total = 0;
        for (int i = 0; i + 1 < order.length; i++) total += Distances.streetKm(stops.get(order[i]), stops.get(order[i + 1]));
        return total;
    }
}
