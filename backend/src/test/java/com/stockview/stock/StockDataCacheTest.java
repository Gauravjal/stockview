package com.stockview.stock;

import static org.hamcrest.Matchers.containsString;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.springframework.test.web.client.ExpectedCount.once;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.header;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.requestTo;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withServerError;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withSuccess;

import com.github.benmanes.caffeine.cache.Cache;
import com.stockview.config.StockCacheConfig;
import java.time.Duration;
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
@ContextConfiguration(classes = StockDataCacheTest.TestConfig.class)
@TestPropertySource(properties = {
        "app.finnhub.api-key=test-key",
        "app.finnhub.base-url=https://example.test"
})
class StockDataCacheTest {
    @Autowired StockDataService service;
    @Autowired CacheManager cacheManager;
    @Autowired MockRestServiceServer server;

    @BeforeEach
    void reset() {
        cacheManager.getCacheNames().forEach(name -> cacheManager.getCache(name).clear());
        server.reset();
    }

    @Test
    void cachesEachStockResponseByItsArguments() {
        var from = LocalDate.of(2025, 1, 1);
        var to = LocalDate.of(2025, 1, 31);
        expect("/search?", "{\"result\":[{\"symbol\":\"AAPL\"}]}");
        expect("/quote?", "{\"c\":123}");
        expect("/stock/profile2?", "{\"ticker\":\"AAPL\"}");
        expect("/company-news?", "[{\"headline\":\"News\"}]");

        assertEquals(service.search("apple"), service.search("apple"));
        assertEquals(service.quote("AAPL"), service.quote("AAPL"));
        assertEquals(service.profile("AAPL"), service.profile("AAPL"));
        assertEquals(service.news("AAPL", from, to), service.news("AAPL", from, to));
        server.verify();
    }

    @Test
    void symbolsAndDateRangesHaveDistinctCacheEntries() {
        var from = LocalDate.of(2025, 1, 1);
        var to = LocalDate.of(2025, 1, 31);
        expect("symbol=AAPL", "{\"c\":123}");
        expect("symbol=MSFT", "{\"c\":456}");
        expect("from=2025-01-01", "[{\"headline\":\"First\"}]");
        expect("from=2025-01-02", "[{\"headline\":\"Second\"}]");

        service.quote("AAPL");
        service.quote("MSFT");
        service.news("AAPL", from, to);
        service.news("AAPL", from.plusDays(1), to);
        server.verify();
    }

    @Test
    void failuresAndEmptyProviderResponsesAreNotCached() {
        server.expect(once(), requestTo(containsString("/quote?")))
                .andRespond(withServerError());
        expect("/quote?", "{}");
        expect("/quote?", "{\"c\":123}");

        assertThrows(ResponseStatusException.class, () -> service.quote("AAPL"));
        service.quote("AAPL");
        assertEquals(123, service.quote("AAPL").get("c").asInt());
        assertEquals(123, service.quote("AAPL").get("c").asInt());
        server.verify();
    }

    @Test
    void eachCacheHasItsOwnExpiryAndSizeLimit() {
        assertPolicy("stockQuote", Duration.ofSeconds(30), 500);
        assertPolicy("stockSearch", Duration.ofMinutes(5), 500);
        assertPolicy("stockNews", Duration.ofMinutes(5), 100);
        assertPolicy("alphaDailyHistory", Duration.ofMinutes(15), 50);
        assertPolicy("stockProfile", Duration.ofHours(24), 500);
        assertPolicy("stockFeatures", Duration.ofMinutes(15), 200);
        assertPolicy("marketStatus", Duration.ofSeconds(30), 50);
    }

    @Test
    void cachesFeatureResponsesByEndpointAndParameters() {
        expect("/stock/metric?", "{\"metric\":{\"peBasicExclExtraTTM\":30}}");
        expect("/stock/peers?", "[\"MSFT\"]");
        expect("/stock/market-status?", "{\"isOpen\":true}");
        var params = java.util.Map.of("symbol", "AAPL", "metric", "all");
        service.feature("/stock/metric", params);
        service.feature("/stock/metric", params);
        service.feature("/stock/peers", java.util.Map.of("symbol", "AAPL"));
        service.feature("/stock/peers", java.util.Map.of("symbol", "AAPL"));
        service.marketStatus("US");
        service.marketStatus("US");
        server.verify();
    }

    @Test
    void searchCacheReusesResultsAcrossCaseAndWhitespace() {
        expect("/search?", "{\"result\":[{\"symbol\":\"AAPL\"}]}");
        assertEquals(service.search("Apple"), service.search(" apple "));
        server.verify();
    }

    private void expect(String path, String body) {
        server.expect(once(), requestTo(containsString(path)))
                .andExpect(header("X-Finnhub-Token", "test-key"))
                .andRespond(withSuccess(body, MediaType.APPLICATION_JSON));
    }

    private void assertPolicy(String name, Duration expiry, long maxSize) {
        Cache<?, ?> nativeCache = (Cache<?, ?>) cacheManager.getCache(name).getNativeCache();
        assertEquals(expiry, nativeCache.policy().expireAfterWrite().orElseThrow().getExpiresAfter());
        assertEquals(maxSize, nativeCache.policy().eviction().orElseThrow().getMaximum());
    }

    @Configuration
    @Import({StockCacheConfig.class, StockDataService.class})
    static class TestConfig {
        @Bean
        RestClient.Builder builder() {
            return RestClient.builder();
        }

        @Bean
        MockRestServiceServer mockServer(RestClient.Builder builder) {
            return MockRestServiceServer.bindTo(builder).build();
        }

        @Bean
        RestClient restClient(RestClient.Builder builder, MockRestServiceServer mockServer) {
            return builder.build();
        }
    }
}
