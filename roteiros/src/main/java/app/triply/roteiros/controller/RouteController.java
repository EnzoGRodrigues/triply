package app.triply.roteiros.controller;

import java.util.Arrays;
import java.util.List;

import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import app.triply.roteiros.dto.OptimizeResponse;
import app.triply.roteiros.dto.RouteRequest;
import app.triply.roteiros.model.RouteSummary;
import app.triply.roteiros.model.Stop;
import app.triply.roteiros.service.RouteCalculator;
import app.triply.roteiros.service.RouteOptimizer;
import jakarta.validation.Valid;

@RestController
@RequestMapping("/v1/route")
public class RouteController {

    private final RouteCalculator calculator;
    private final RouteOptimizer optimizer;

    public RouteController(RouteCalculator calculator, RouteOptimizer optimizer) {
        this.calculator = calculator;
        this.optimizer = optimizer;
    }

    /** Percurso na ordem recebida. */
    @PostMapping("/summary")
    RouteSummary summary(@Valid @RequestBody RouteRequest request) {
        return calculator.summarize(request.toStops(), request.mode());
    }

    /** Melhor ordem (partida fixa) e o percurso nessa ordem. */
    @PostMapping("/optimize")
    OptimizeResponse optimize(@Valid @RequestBody RouteRequest request) {
        List<Stop> stops = request.toStops();
        int[] order = optimizer.optimize(stops);
        List<Stop> reordered = Arrays.stream(order).mapToObj(stops::get).toList();
        return new OptimizeResponse(
                Arrays.stream(order).boxed().toList(),
                calculator.summarize(reordered, request.mode()));
    }
}
