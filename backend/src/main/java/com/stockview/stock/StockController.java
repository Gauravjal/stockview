package com.stockview.stock;

import com.fasterxml.jackson.databind.JsonNode;
import jakarta.validation.constraints.Pattern;
import java.time.LocalDate;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.http.HttpStatus;

@Validated
@RestController
@RequestMapping("/api/stocks")
public class StockController {
    private static final String SYMBOL_PATTERN = "^[A-Za-z0-9.\\-]{1,20}$";
    private final StockDataService stockDataService;
    private final AlphaVantageService alphaVantageService;

    public StockController(StockDataService stockDataService, AlphaVantageService alphaVantageService) {
        this.stockDataService = stockDataService;
        this.alphaVantageService = alphaVantageService;
    }

    @GetMapping("/search")
    public JsonNode search(@RequestParam @Pattern(regexp = "^[A-Za-z0-9 .\\-]{1,64}$") String q) {
        return stockDataService.search(q.trim());
    }

    @GetMapping("/{symbol}/quote")
    public JsonNode quote(@PathVariable @Pattern(regexp = SYMBOL_PATTERN) String symbol) {
        return stockDataService.quote(symbol.toUpperCase());
    }

    @GetMapping("/{symbol}/profile")
    public JsonNode profile(@PathVariable @Pattern(regexp = SYMBOL_PATTERN) String symbol) {
        return stockDataService.profile(symbol.toUpperCase());
    }

    @GetMapping("/{symbol}/candles")
    public JsonNode candles(
            @PathVariable @Pattern(regexp = SYMBOL_PATTERN) String symbol,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to) {
        LocalDate today = LocalDate.now();
        LocalDate end = to == null ? today : to;
        LocalDate start = from == null ? end.minusYears(3) : from;
        if (start.isAfter(end) || start.isBefore(end.minusYears(10))) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid candle date range");
        }
        return alphaVantageService.toCandleResponse(
                alphaVantageService.dailyHistory(symbol.toUpperCase(java.util.Locale.ROOT)), start, end);
    }

    @GetMapping("/{symbol}/news")
    public JsonNode news(
            @PathVariable @Pattern(regexp = SYMBOL_PATTERN) String symbol,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to) {
        LocalDate end = to == null ? LocalDate.now() : to;
        LocalDate start = from == null ? end.minusDays(7) : from;
        if (start.isAfter(end) || start.isBefore(end.minusDays(30))) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid news date range");
        }
        return stockDataService.news(symbol.toUpperCase(), start, end);
    }

    @GetMapping("/{symbol}/earnings")
    public JsonNode earnings(@PathVariable @Pattern(regexp = SYMBOL_PATTERN) String symbol) {
        return alphaVantageService.earnings(symbol.toUpperCase(java.util.Locale.ROOT));
    }
}
