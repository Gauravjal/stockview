package com.stockview.stock;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;

import java.time.LocalDate;
import java.util.Map;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.mockito.Mockito;
import org.springframework.web.server.ResponseStatusException;

class StockFeatureControllerTest {
    private StockDataService service;
    private StockFeatureController controller;

    @BeforeEach
    void setUp() {
        service = Mockito.mock(StockDataService.class);
        controller = new StockFeatureController(service);
    }

    @ParameterizedTest
    @CsvSource({
            "peers, /stock/peers",
            "recommendations, /stock/recommendation",
            "filings, /stock/filings",
            "reported-financials, /stock/financials-reported"
    })
    void forwardsSymbolEndpoints(String feature, String path) {
        controller.companyFeature("aapl", feature, null, null);
        verify(service).feature(path, Map.of("symbol", "AAPL"));
    }

    @Test
    void appliesFreeTierParameters() {
        controller.companyFeature("AAPL", "metrics", null, null);
        controller.companyFeature("AAPL", "earnings", null, null);
        verify(service).feature("/stock/metric", Map.of("symbol", "AAPL", "metric", "all"));
        verify(service).feature("/stock/earnings", Map.of("symbol", "AAPL", "limit", "4"));
    }

    @ParameterizedTest
    @CsvSource({
            "insider-sentiment, /stock/insider-sentiment",
            "insider-transactions, /stock/insider-transactions",
            "dividends, /stock/dividend",
            "lobbying, /stock/lobbying",
            "government-spending, /stock/usa-spending",
            "patents, /stock/uspto-patent",
            "visa-applications, /stock/visa-application"
    })
    void forwardsDatedCompanyEndpoints(String feature, String path) {
        controller.companyFeature("aapl", feature,
                LocalDate.parse("2025-01-01"), LocalDate.parse("2025-02-01"));
        verify(service).feature(path, Map.of(
                "symbol", "AAPL", "from", "2025-01-01", "to", "2025-02-01"));
    }

    @ParameterizedTest
    @CsvSource({
            "holidays, /stock/market-holiday",
            "symbols, /stock/symbol"
    })
    void forwardsExchangeEndpoints(String feature, String path) {
        controller.marketFeature(feature, "us", null, null);
        verify(service).feature(path, Map.of("exchange", "US"));
    }

    @Test
    void forwardsOtherMarketEndpoints() {
        controller.marketFeature("status", "us", null, null);
        controller.marketFeature("news", "US", null, null);
        controller.marketFeature("fda-calendar", "US", null, null);
        controller.marketFeature("ipo-calendar", "US",
                LocalDate.parse("2025-01-01"), LocalDate.parse("2025-02-01"));
        controller.marketFeature("earnings-calendar", "US",
                LocalDate.parse("2025-01-01"), LocalDate.parse("2025-02-01"));
        verify(service).marketStatus("US");
        verify(service).feature("/news", Map.of("category", "general"));
        verify(service).feature("/fda-advisory-committee-calendar", Map.of());
        verify(service).feature("/calendar/ipo", Map.of("from", "2025-01-01", "to", "2025-02-01"));
        verify(service).feature("/calendar/earnings", Map.of("from", "2025-01-01", "to", "2025-02-01"));
    }

    @Test
    void rejectsUnknownFeaturesAndInvalidDatesWithoutCallingProvider() {
        assertEquals(404, assertThrows(ResponseStatusException.class,
                () -> controller.companyFeature("AAPL", "../quote", null, null))
                .getStatusCode().value());
        assertEquals(400, assertThrows(ResponseStatusException.class,
                () -> controller.companyFeature("AAPL", "patents",
                        LocalDate.parse("2025-02-01"), LocalDate.parse("2025-01-01")))
                .getStatusCode().value());
        assertEquals(400, assertThrows(ResponseStatusException.class,
                () -> controller.marketFeature("news", "US", LocalDate.now(), null))
                .getStatusCode().value());
        verifyNoInteractions(service);
    }
}
