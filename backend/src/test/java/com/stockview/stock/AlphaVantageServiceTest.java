package com.stockview.stock;

import static org.hamcrest.Matchers.containsString;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.springframework.test.web.client.ExpectedCount.once;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.requestTo;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withSuccess;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.stockview.config.StockCacheConfig;
import java.time.LocalDate;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.cache.CacheManager;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.test.context.ContextConfiguration;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.context.junit.jupiter.SpringJUnitConfig;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.web.client.RestClient;
import org.springframework.web.server.ResponseStatusException;

@SpringJUnitConfig
@ContextConfiguration(classes = AlphaVantageServiceTest.TestConfig.class)
@TestPropertySource(properties = {
        "app.alpha-vantage.api-key=test-key",
        "app.alpha-vantage.base-url=https://example.test/query"
})
class AlphaVantageServiceTest {
    @Autowired AlphaVantageService service;
    @Autowired MockRestServiceServer server;
    @Autowired CacheManager caches;

    @BeforeEach
    void reset() {
        caches.getCache("alphaDailyHistory").clear();
        caches.getCache("alphaEarnings").clear();
        server.reset();
    }

    @Test
    void convertsSortedCandlesAndReusesHistoryAcrossDateRanges() {
        server.expect(once(), requestTo(containsString("function=TIME_SERIES_DAILY")))
                .andExpect(requestTo(containsString("outputsize=compact")))
                .andRespond(withSuccess("""
                        {"Time Series (Daily)":{
                          "2025-01-03":{"1. open":"10","2. high":"13","3. low":"9","4. close":"12","5. volume":"100"},
                          "2025-01-02":{"1. open":"8","2. high":"11","3. low":"7","4. close":"10","5. volume":"200"}
                        }}
                        """, MediaType.APPLICATION_JSON));
        var history = service.dailyHistory("AAPL");
        var all = service.toCandleResponse(history, LocalDate.parse("2025-01-01"), LocalDate.parse("2025-01-03"));
        assertEquals("ok", all.get("s").asText());
        assertEquals(2, all.get("t").size());
        assertEquals(8, all.get("o").get(0).asDouble());
        assertEquals(100, all.get("v").get(1).asDouble());
        var filtered = service.toCandleResponse(service.dailyHistory("AAPL"),
                LocalDate.parse("2025-01-03"), LocalDate.parse("2025-01-03"));
        assertEquals(1, filtered.get("t").size());
        assertEquals(12, filtered.get("c").get(0).asDouble());
        assertEquals("no_data", service.toCandleResponse(history, LocalDate.parse("2024-01-01"),
                LocalDate.parse("2024-01-31")).get("s").asText());
        server.verify();
    }

    @Test
    void providerErrorsAreNotCachedOrExposed() {
        server.expect(once(), requestTo(containsString("/query?")))
                .andRespond(withSuccess("{\"Information\":\"secret provider detail\"}", MediaType.APPLICATION_JSON));
        server.expect(once(), requestTo(containsString("/query?")))
                .andRespond(withSuccess("{\"Error Message\":\"invalid\"}", MediaType.APPLICATION_JSON));
        var exception = assertThrows(ResponseStatusException.class, () -> service.dailyHistory("AAPL"));
        assertEquals(503, exception.getStatusCode().value());
        assertFalse(exception.getReason().contains("secret provider detail"));
        assertEquals(502, assertThrows(ResponseStatusException.class,
                () -> service.dailyHistory("AAPL")).getStatusCode().value());
        server.verify();
    }

    @Test
    void malformedCandlesAreRejected() {
        server.expect(once(), requestTo(containsString("/query?")))
                .andRespond(withSuccess("{\"Time Series (Daily)\":{\"2025-01-01\":{\"1. open\":\"bad\"}}}",
                        MediaType.APPLICATION_JSON));
        assertEquals(502, assertThrows(ResponseStatusException.class,
                () -> service.dailyHistory("AAPL")).getStatusCode().value());
        server.verify();
    }

    @Test
    void fetchesAndCachesQuarterlyEarningsBySymbol() {
        server.expect(once(), requestTo(containsString("function=EARNINGS")))
                .andExpect(requestTo(containsString("symbol=AAPL")))
                .andRespond(withSuccess("""
                        {"symbol":"AAPL","quarterlyEarnings":[
                          {"fiscalDateEnding":"2024-12-31","reportedDate":"2025-01-30",
                           "reportedEPS":"2.40","estimatedEPS":"2.35","surprise":"0.05"}
                        ]}
                        """, MediaType.APPLICATION_JSON));
        assertEquals("2025-01-30", service.earnings("AAPL").get(0).path("reportedDate").asText());
        assertEquals("2.40", service.earnings("AAPL").get(0).path("reportedEPS").asText());
        server.verify();
    }

    @Test
    void rejectsMalformedOrMismatchedEarningsWithoutCaching() {
        server.expect(once(), requestTo(containsString("function=EARNINGS")))
                .andRespond(withSuccess("{\"symbol\":\"AAPL\"}", MediaType.APPLICATION_JSON));
        server.expect(once(), requestTo(containsString("function=EARNINGS")))
                .andRespond(withSuccess("{\"symbol\":\"MSFT\",\"quarterlyEarnings\":[]}", MediaType.APPLICATION_JSON));
        server.expect(once(), requestTo(containsString("function=EARNINGS")))
                .andRespond(withSuccess("{\"symbol\":\"AAPL\",\"quarterlyEarnings\":[]}", MediaType.APPLICATION_JSON));
        assertEquals(502, assertThrows(ResponseStatusException.class,
                () -> service.earnings("AAPL")).getStatusCode().value());
        assertEquals(502, assertThrows(ResponseStatusException.class,
                () -> service.earnings("AAPL")).getStatusCode().value());
        assertEquals(0, service.earnings("AAPL").size());
        server.verify();
    }

    @Test
    void earningsProviderErrorsAreNotCached() {
        server.expect(once(), requestTo(containsString("function=EARNINGS")))
                .andRespond(withSuccess("{\"Information\":\"quota reached\"}", MediaType.APPLICATION_JSON));
        server.expect(once(), requestTo(containsString("function=EARNINGS")))
                .andRespond(withSuccess("{\"symbol\":\"AAPL\",\"quarterlyEarnings\":[]}", MediaType.APPLICATION_JSON));
        assertEquals(503, assertThrows(ResponseStatusException.class,
                () -> service.earnings("AAPL")).getStatusCode().value());
        assertEquals(0, service.earnings("AAPL").size());
        server.verify();
    }

    @Configuration
    @Import({StockCacheConfig.class, AlphaVantageService.class})
    static class TestConfig {
        @Bean ObjectMapper objectMapper() { return new ObjectMapper(); }
        @Bean RestClient.Builder builder() { return RestClient.builder(); }
        @Bean MockRestServiceServer mockServer(RestClient.Builder builder) {
            return MockRestServiceServer.bindTo(builder).build();
        }
        @Bean RestClient restClient(RestClient.Builder builder, MockRestServiceServer mockServer) {
            return builder.build();
        }
    }
}
