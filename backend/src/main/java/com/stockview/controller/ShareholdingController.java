package com.stockview.controller;

import com.stockview.entity.ShareholdingDocument;
import com.stockview.service.ShareholdingService;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/stock-features/companies/{symbol}/shareholding")
public class ShareholdingController {

    private final ShareholdingService service;

    public ShareholdingController(ShareholdingService service) {
        this.service = service;
    }

    @GetMapping
    public ShareholdingDocument get(
            @PathVariable String symbol,
            @RequestParam(defaultValue = "false") boolean refresh) {
        return service.getShareholding(symbol, refresh);
    }
}
