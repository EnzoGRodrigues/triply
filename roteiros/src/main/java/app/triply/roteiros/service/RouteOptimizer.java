package app.triply.roteiros.service;

import java.util.ArrayList;
import java.util.List;
import java.util.stream.IntStream;

import org.springframework.stereotype.Component;

import app.triply.roteiros.model.Stop;

/**
 * Otimiza a ordem das paradas de um percurso aberto (não volta ao início). A parada 0 é o
 * ponto de partida e fica fixa; a última é livre. O custo é a distância (km), não o tempo.
 *
 * Algoritmo: vizinho mais próximo a partir da parada 0, depois 2-opt até não melhorar.
 * O 2-opt também roda sobre a ordem recebida, e fica a melhor das duas: assim o resultado
 * nunca é pior que a ordem original. Empates vão para o menor índice (determinístico).
 */
@Component
public class RouteOptimizer {

    private static final double EPSILON = 1e-9;

    /** Devolve a nova ordem como permutação dos índices recebidos, com order[0] == 0. */
    public int[] optimize(List<Stop> stops) {
        int n = stops.size();
        if (n <= 2) return IntStream.range(0, n).toArray();

        double[][] dist = new double[n][n];
        for (int i = 0; i < n; i++) {
            for (int j = 0; j < n; j++) {
                dist[i][j] = Distances.streetKm(stops.get(i), stops.get(j));
            }
        }

        int[] fromNearest = twoOpt(nearestNeighbor(dist), dist);
        int[] fromOriginal = twoOpt(IntStream.range(0, n).toArray(), dist);
        return pathKm(fromOriginal, dist) < pathKm(fromNearest, dist) - EPSILON ? fromOriginal : fromNearest;
    }

    static double pathKm(int[] order, double[][] dist) {
        double total = 0;
        for (int i = 0; i + 1 < order.length; i++) total += dist[order[i]][order[i + 1]];
        return total;
    }

    private static int[] nearestNeighbor(double[][] dist) {
        int n = dist.length;
        boolean[] visited = new boolean[n];
        List<Integer> order = new ArrayList<>(n);
        int current = 0;
        visited[0] = true;
        order.add(0);
        for (int step = 1; step < n; step++) {
            int next = -1;
            for (int j = 0; j < n; j++) {
                if (!visited[j] && (next == -1 || dist[current][j] < dist[current][next] - EPSILON)) next = j;
            }
            visited[next] = true;
            order.add(next);
            current = next;
        }
        return order.stream().mapToInt(Integer::intValue).toArray();
    }

    /**
     * 2-opt para caminho aberto: inverte o trecho order[i..k] (i ≥ 1, mantém a partida) quando
     * isso encurta o percurso. Se k é a última parada, não há aresta depois dela para trocar.
     */
    private static int[] twoOpt(int[] initial, double[][] dist) {
        int[] order = initial.clone();
        int n = order.length;
        boolean improved = true;
        while (improved) {
            improved = false;
            for (int i = 1; i < n - 1; i++) {
                for (int k = i + 1; k < n; k++) {
                    double before = dist[order[i - 1]][order[i]];
                    double after = dist[order[i - 1]][order[k]];
                    if (k < n - 1) {
                        before += dist[order[k]][order[k + 1]];
                        after += dist[order[i]][order[k + 1]];
                    }
                    if (after < before - EPSILON) {
                        reverse(order, i, k);
                        improved = true;
                    }
                }
            }
        }
        return order;
    }

    private static void reverse(int[] order, int from, int to) {
        while (from < to) {
            int tmp = order[from];
            order[from++] = order[to];
            order[to--] = tmp;
        }
    }
}
